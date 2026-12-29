#!/usr/bin/env python3
"""Fills in the genre of MP3 files that don't have one, for good.

It runs on the Pi, next to Navidrome, and is not part of the app. It asks
MusicBrainz (musicbrainz.org, a free music database) for the genres of every
album, or of the artist when the album isn't known there, and saves them in the
files. Navidrome reads them from there.

    python3 genres.py /path/to/music            only shows what it would do
    python3 genres.py /path/to/music --write    saves the genres
    python3 genres.py /path/to/music --undo     takes them out again

Songs that already have a genre are left alone, so for new music you just run
it again. You can stop it with Ctrl+C at any time; it goes on where it was.

Next to this script it keeps:
    genres-found.json    the answers it got, so it never asks twice
    genres-check.txt     what to look at yourself: albums it found nothing for, and
                         artists that could be someone else with the same name
    genres-changed.txt   the files it changed, for --undo
    my-genres.txt        yours, if you make it. One "Artist = genre" per line;
                         this always wins over MusicBrainz.

Needs Python 3.7 or newer and nothing else.
"""

import argparse
import json
import os
import re
import shutil
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
FOUND = os.path.join(HERE, "genres-found.json")
CHECK = os.path.join(HERE, "genres-check.txt")
CHANGED = os.path.join(HERE, "genres-changed.txt")
MINE = os.path.join(HERE, "my-genres.txt")

MAX_GENRES = 3  # per song, the one with the most votes first
ENOUGH = 0.5  # the others need at least this part of the votes of the first
FEW_VOTES = 2  # an album with fewer votes than this: rather ask for the artist
PAUSE = 1.1  # seconds between questions; MusicBrainz allows one per second
TRIES = 40  # MusicBrainz is often busy for a moment, so ask again

# Artists with a "/" in their name. In others it's between two artists.
SLASH_NAMES = {"ac/dc"}


# ─── The tags inside an MP3 (ID3v2.3 and 2.4) ───────────────────────────────


class CannotRead(Exception):
    """This file is not built in a way the script knows, so it stays as it is."""


def to_int(b, version):
    """Sizes are 4 bytes; in version 2.4 only 7 bits of each are used."""
    if version == 4:
        if any(x & 0x80 for x in b):
            raise CannotRead("strange sizes")
        return b[0] << 21 | b[1] << 14 | b[2] << 7 | b[3]
    return int.from_bytes(b, "big")


def to_bytes(n, version):
    if version == 4:
        return bytes([n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127])
    return n.to_bytes(4, "big")


def read_tag(f):
    """Returns (version, frames, where the sound starts). A frame is one field,
    like the title or the cover: its name, 2 bytes of settings and its content."""
    head = f.read(10)
    if len(head) < 10 or head[:3] != b"ID3":
        raise CannotRead("no tags")
    version, flags = head[3], head[5]
    if version not in (3, 4) or flags:
        raise CannotRead("an unusual kind of tags")
    size = to_int(head[6:10], 4)
    data = f.read(size)
    if len(data) < size:
        raise CannotRead("the file is not complete")
    frames, at = [], 0
    while at + 10 <= size and data[at] != 0:
        name = data[at : at + 4]
        if not re.fullmatch(rb"[A-Z0-9]{4}", name):
            raise CannotRead("damaged tags")
        length = to_int(data[at + 4 : at + 8], version)
        end = at + 10 + length
        if end > size:
            raise CannotRead("damaged tags")
        frames.append((name, data[at + 8 : at + 10], data[at + 10 : end]))
        at = end
    if any(data[at:]):  # after the last field there may only be empty space
        raise CannotRead("damaged tags")
    return version, frames, 10 + size


def text_of(frames, name):
    for frame, _, content in frames:
        if frame == name and content:
            code = {0: "latin-1", 1: "utf-16", 2: "utf-16-be", 3: "utf-8"}.get(
                content[0], "latin-1"
            )
            text = content[1:].decode(code, "replace")
            return text.replace("\0", "/").strip("/ ")
    return ""


def genre_frame(genre):
    try:
        content = b"\0" + genre.encode("latin-1")
    except UnicodeEncodeError:
        content = b"\1" + genre.encode("utf-16")
    return (b"TCON", b"\0\0", content)


def save_genre(path, genre):
    """Puts the genre in the file, or takes it out when it's None. Works on a
    copy, and that only takes the place of the file once it's checked: the sound
    and all the other fields must be exactly the same."""
    path = os.path.realpath(path)
    copy = path + ".genre-tmp"
    try:
        with open(path, "rb") as old:
            version, frames, start = read_tag(old)
            others = [frame for frame in frames if frame[0] != b"TCON"]
            new = others + ([genre_frame(genre)] if genre else [])
            body = b"".join(
                name + to_bytes(len(content), version) + flags + content
                for name, flags, content in new
            )
            body += bytes(1024)  # some empty space, as other programs do
            old.seek(start)
            with open(copy, "wb") as out:
                out.write(b"ID3" + bytes([version, 0, 0]) + to_bytes(len(body), 4))
                out.write(body)
                shutil.copyfileobj(old, out, 1 << 20)
                out.flush()
                os.fsync(out.fileno())

        with open(path, "rb") as old, open(copy, "rb") as out:
            _, now, new_start = read_tag(out)
            if now != new:
                raise CannotRead("the check of the tags failed")
            old.seek(start)
            out.seek(new_start)
            while True:
                a, b = old.read(1 << 20), out.read(1 << 20)
                if a != b:
                    raise CannotRead("the check of the sound failed")
                if not a:
                    break

        # Same owner and rights as before, so Navidrome can still read it.
        shutil.copymode(path, copy)
        if hasattr(os, "chown"):
            was = os.stat(path)
            try:
                os.chown(copy, was.st_uid, was.st_gid)
            except PermissionError:
                pass  # only the administrator may give files away
        os.replace(copy, path)
    finally:
        if os.path.exists(copy):
            os.remove(copy)


# ─── MusicBrainz ────────────────────────────────────────────────────────────


class NoConnection(Exception):
    pass


def ask(path, **query):
    url = "https://musicbrainz.org/ws/2/%s?%s" % (path, urllib.parse.urlencode(query))
    request = urllib.request.Request(
        url, headers={"User-Agent": "music-genre-tagger/1.0"}
    )
    for _ in range(TRIES):
        time.sleep(PAUSE)
        try:
            with urllib.request.urlopen(request, timeout=20) as answer:
                return answer.read().decode("utf-8")
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504):
                raise NoConnection("MusicBrainz said: error %d" % error.code)
        except OSError:  # no internet, or too slow
            time.sleep(2)
    raise NoConnection("can't reach MusicBrainz")


def plain(text):
    """For comparing names: no capitals, accents, spaces or punctuation."""
    text = unicodedata.normalize("NFKD", text.casefold().replace("&", "and"))
    return "".join(c for c in text if c.isalnum())


def without_extras(album):
    """ "The Fame Monster (Deluxe Edition)" → "The Fame Monster" """
    return re.sub(r"\s*[(\[][^)\]]*[)\]]", "", album).strip() or album


def quoted(text):
    return '"%s"' % text.replace("\\", "\\\\").replace('"', '\\"')


class Genres:
    def __init__(self):
        self.found = {}
        if os.path.exists(FOUND):
            with open(FOUND, encoding="utf-8") as f:
                self.found = json.load(f)
        self.mine = {}
        if os.path.exists(MINE):
            with open(MINE, encoding="utf-8-sig") as f:
                for line in f:
                    artist, equals, genre = line.rpartition("=")
                    if equals and genre.strip():
                        self.mine[plain(artist)] = genre.strip()

    def remember(self, key, make):
        if key not in self.found:
            self.found[key] = make()
            with open(FOUND + ".tmp", "w", encoding="utf-8") as f:
                json.dump(self.found, f, ensure_ascii=False, indent=1)
            os.replace(FOUND + ".tmp", FOUND)
        return self.found[key]

    def votes(self, item):
        """People also tag things like "2010s"; only keep the real genres."""
        real = self.remember(
            "all genres", lambda: ask("genre/all", fmt="txt").splitlines()
        )
        votes = [
            (tag["count"], tag["name"])
            for tag in item.get("tags", [])
            if tag["count"] > 0 and tag["name"] in real
        ]
        return sorted(votes, key=lambda vote: -vote[0])

    def best(self, items):
        """Of the albums or artists with the right name, the one with the most
        votes: that's the well-known one."""
        votes = [self.votes(item) for item in items]
        return max(votes, key=lambda v: sum(n for n, _ in v), default=[])

    def of_album(self, artist, album):
        title = without_extras(album)

        def look():
            answer = json.loads(
                ask(
                    "release-group",
                    query="releasegroup:%s AND artist:%s"
                    % (quoted(title), quoted(artist)),
                    fmt="json",
                    limit=25,
                )
            )
            return self.best(
                item
                for item in answer["release-groups"]
                if plain(without_extras(item["title"])) == plain(title)
                and any(
                    plain(artist) in (plain(c["name"]), plain(c["artist"]["name"]))
                    for c in item.get("artist-credit", [])
                )
            )

        return self.remember("album|%s|%s" % (plain(artist), title.casefold()), look)

    def of_artist(self, artist):
        def look():
            answer = json.loads(
                ask(
                    "artist",
                    query="artist:%s OR alias:%s" % (quoted(artist), quoted(artist)),
                    fmt="json",
                    limit=10,
                )
            )
            same = [a for a in answer["artists"] if plain(a["name"]) == plain(artist)]
            alias = [
                a
                for a in answer["artists"]
                if any(plain(x["name"]) == plain(artist) for x in a.get("aliases", []))
            ]
            return self.best(same or alias)

        return self.remember("artist|%s" % artist.casefold(), look)

    def find(self, artist, album):
        """Returns the genres as they go in the file, and where they're from."""
        if plain(artist) in self.mine:
            return self.mine[plain(artist)], "yours"
        votes = self.of_album(artist, album) if album else []
        source = "album"
        if not votes or votes[0][0] < FEW_VOTES:
            of_artist = self.of_artist(artist)
            if of_artist:
                votes, source = of_artist, "artist"
        if not votes:
            return None, ""
        most = votes[0][0]
        names = [name for count, name in votes if count >= most * ENOUGH]
        return "; ".join(names[:MAX_GENRES]), source


# ─── Going through the music ────────────────────────────────────────────────


def main_artist(artist):
    """ "Rihanna/Drake" → "Rihanna" """
    if artist.casefold() in SLASH_NAMES:
        return artist
    return re.split(r"/|;", artist)[0].strip()


def mp3s(folder):
    for where, folders, files in os.walk(folder):
        folders.sort()
        for name in sorted(files):
            if name.lower().endswith(".mp3") and not name.startswith("._"):
                yield os.path.join(where, name)


def undo(folder):
    if not os.path.exists(CHANGED):
        return print("Nothing to undo.")
    with open(CHANGED, encoding="utf-8", errors="surrogateescape") as f:
        changed = set(f.read().splitlines())
    done = 0
    for path in mp3s(folder):
        if path in changed:
            save_genre(path, None)
            changed.remove(path)
            done += 1
    with open(CHANGED, "w", encoding="utf-8", errors="surrogateescape") as f:
        f.writelines(path + "\n" for path in sorted(changed))
    print("Took the genre out of %d songs again." % done)


def fill_in(folder, write):
    print("Looking through %s ..." % folder)
    albums, problems, have, total = {}, [], 0, 0
    for path in mp3s(folder):
        total += 1
        try:
            with open(path, "rb") as f:
                _, frames, _ = read_tag(f)
        except (CannotRead, OSError) as error:
            problems.append("%s: %s" % (path, error))
            continue
        artist = main_artist(text_of(frames, b"TPE1") or text_of(frames, b"TPE2"))
        if text_of(frames, b"TCON"):
            have += 1
        elif not artist:
            problems.append("%s: no artist" % path)
        else:
            key = (artist, text_of(frames, b"TALB"))
            albums.setdefault(key, []).append(path)
    if total == 0:
        return print("There are no MP3 files in this folder.")

    todo = sum(map(len, albums.values()))
    print(
        "%d songs: %d already have a genre, %d (from %d albums) don't.\n"
        % (total, have, todo, len(albums))
    )
    genres, missing, unsure, done = Genres(), [], [], 0
    try:
        for number, ((artist, album), paths) in enumerate(albums.items(), 1):
            genre, source = genres.find(artist, album)
            print(
                "[%d/%d] %s - %s (%d): %s"
                % (
                    number,
                    len(albums),
                    artist,
                    album or "no album",
                    len(paths),
                    "%s  [%s]" % (genre, source) if genre else "NOT FOUND",
                ),
                flush=True,
            )
            if not genre:
                missing.append("%s - %s (%d songs)" % (artist, album, len(paths)))
                continue
            if source == "artist":
                unsure.append("%s - %s: %s" % (artist, album, genre))
            for path in paths:
                if write:
                    try:
                        # Written down first, so --undo never misses one.
                        with open(
                            CHANGED, "a", encoding="utf-8", errors="surrogateescape"
                        ) as f:
                            f.write(path + "\n")
                        save_genre(path, genre)
                    except (CannotRead, OSError) as error:
                        problems.append("%s: %s" % (path, error))
                        continue
                done += 1
    except KeyboardInterrupt:
        print("\nStopped. Run it again to go on from here.")
    except NoConnection as error:
        print("\nStopped: %s. Run it again later to go on from here." % error)
    except OSError as error:  # for example when the disk is full
        print("\nStopped: %s" % error)
    else:
        with open(CHECK, "w", encoding="utf-8") as f:
            f.write("NOT FOUND\n")
            f.writelines(line + "\n" for line in missing)
            f.write("\nONLY THE ARTIST'S NAME WAS FOUND: IS IT THE RIGHT ONE?\n")
            f.writelines(line + "\n" for line in unsure)

    print()
    if write:
        print("Saved the genre in %d songs." % done)
    else:
        print("Trial: nothing was changed. %d songs would get a genre." % done)
        print("Add --write to save them.")
    if missing or unsure:
        print(
            "%d albums not found and %d to check, see %s"
            % (len(missing), len(unsure), CHECK)
        )
    if problems:
        print("%d files were left alone:" % len(problems))
        for problem in problems[:20]:
            print("  " + problem)


def main():
    # Names with unusual letters must not stop the script.
    sys.stdout.reconfigure(errors="replace")
    parser = argparse.ArgumentParser(
        description="Fills in missing genres in MP3 files. Without --write it "
        "only shows what it would do."
    )
    parser.add_argument("folder", help="your music, or just one album to try it")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--write", action="store_true", help="save the genres")
    group.add_argument("--undo", action="store_true", help="take them out again")
    options = parser.parse_args()
    folder = os.path.abspath(options.folder)
    if not os.path.isdir(folder):
        sys.exit("This folder doesn't exist: %s" % folder)
    if options.undo:
        undo(folder)
    else:
        fill_in(folder, options.write)


if __name__ == "__main__":
    main()
