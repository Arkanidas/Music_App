import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ReactNode, useState } from 'react';
import {
  FlatList,
  ScrollView,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryTabs } from '../components/CategoryTabs';
import { ColorPicker } from '../components/ColorPicker';
import { CoverPreview } from '../components/CoverPreview';
import { IconInput } from '../components/IconInput';
import { SpotlightBackground } from '../components/SpotlightBackground';
import { PillSwitch } from '../components/PillSwitch';
import {
  CoverIcon,
  findIcon,
  ICON_TABS,
  iconsForTab,
  IconTab,
} from '../data/coverOptions';
import { useFormSave } from '../hooks/useFormSave';
import { usePlaylist } from '../hooks/usePlaylist';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { PlaylistsStackParamList } from '../navigation/PlaylistsStack';
import { useCoverStore } from '../store/coverStore';
import { usePlaylistStore } from '../store/playlistStore';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<PlaylistsStackParamList, 'EditCover'>;
type Tab = 'background' | 'icon';

const TABS: { value: Tab; label: string }[] = [
  { value: 'background', label: 'Background' },
  { value: 'icon', label: 'Icon' },
];

// The page's light before a background colour is picked: the app's purple.
const DEFAULT_LIGHT = '#5E1DB0';

const COLUMNS = 4;
const GAP = 12; // space between tiles
const PANEL_MARGIN = 12; // space between the panel and the screen edges
const PANEL_PADDING = 14; // space inside the panel

// The page for editing a playlist: a preview of the cover at the top, a field
// for the name, a switch between Background and Icon, and one panel below that
// lists the choices for whichever is active. Nothing is changed until you tap
// Save.
export function EditCoverScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const insets = useSafeAreaInsets();
  const pillSpace = usePillSpace();
  const { width } = useWindowDimensions();
  const { playlist } = usePlaylist(playlistId);

  // Start from the cover saved earlier, if there is one.
  const saved = useCoverStore(state => state.covers[playlistId]);
  const saveCover = useCoverStore(state => state.saveCover);

  // The picks on this page. They only become the real cover on Save,
  // so Cancel can simply leave without undoing anything.
  const [background, setBackground] = useState(saved?.background ?? null);
  const [iconId, setIconId] = useState(saved?.iconId ?? null);

  const [tab, setTab] = useState<Tab>('icon');
  const [iconTab, setIconTab] = useState<IconTab>(ICON_TABS[0]);

  // The name. Liked Songs and other people's playlists keep theirs.
  const listed = usePlaylistStore(state =>
    state.list.find(p => p.id === playlistId),
  );
  const canRename = listed?.editable ?? false;
  const oldName = listed?.name ?? '';
  const [name, setName] = useState(oldName);
  const title = name.trim();
  const { saving, save } = useFormSave();
  const canSave = !saving && (!canRename || title !== '');

  const onSave = () => {
    const newCover =
      background !== (saved?.background ?? null) ||
      iconId !== (saved?.iconId ?? null);
    const keepCover = () => {
      if (newCover) saveCover(playlistId, { background, iconId });
    };
    if (!canRename || title === oldName) {
      keepCover();
      navigation.goBack();
      return;
    }
    // A new name has to wait for the Pi.
    save({
      name: title,
      work: async () => {
        await usePlaylistStore.getState().rename(playlistId, title);
        keepCover();
      },
      done: 'has been saved',
      failed: "couldn't be saved on the Pi",
    });
  };

  // Tile size: the panel's inner width split into 4 columns with gaps.
  const panelInner = width - PANEL_MARGIN * 2 - PANEL_PADDING * 2;
  const tileSize = (panelInner - GAP * (COLUMNS - 1)) / COLUMNS;
  // A bit smaller when the name field needs room too.
  const previewSize = Math.min(width * (canRename ? 0.48 : 0.6), 260);

  return (
    <View style={styles.screen}>
      {/* A light from above in the picked colour (purple until one is
          picked), so the whole page takes on the cover's colour. */}
      <SpotlightBackground color={background ?? DEFAULT_LIGHT} />

      {/* ── Top bar ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={navigation.goBack}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.textButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>
          {canRename ? 'Edit playlist' : 'Edit cover'}
        </Text>
        <Pressable
          onPress={onSave}
          disabled={!canSave}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          style={({ pressed }) => [
            styles.textButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.saveText, !canSave && styles.saveOff]}>
            Save
          </Text>
        </Pressable>
      </View>

      {/* ── Preview ── */}
      <View style={styles.previewWrap}>
        <View
          style={[
            styles.previewShadow,
            {
              borderRadius: previewSize * 0.2,
              // The glow around the cover is the cover's own colour.
              shadowColor: background ?? colors.accent,
            },
          ]}
        >
          <CoverPreview
            size={previewSize}
            background={background}
            icon={findIcon(iconId)}
            fallback={playlist?.coverArt ?? null}
          />
        </View>
      </View>

      {/* ── Name ── */}
      {canRename && (
        <View style={styles.name}>
          <IconInput
            icon="pencil-outline"
            label="Playlist name"
            placeholder="Give your playlist a name"
            value={name}
            onChange={setName}
          />
        </View>
      )}

      {/* ── Background / Icon switch ── */}
      <View style={[styles.switchWrap, canRename && styles.switchCloser]}>
        <PillSwitch options={TABS} selected={tab} onSelect={setTab} />
      </View>

      {/* ── The options panel: same container for both tabs ── */}
      <View style={[styles.panel, { marginBottom: pillSpace }]}>
        {tab === 'background' ? (
          // Colours: the whole picker scrolls if it doesn't fit.
          <ScrollView
            key="background"
            contentContainerStyle={styles.colorContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ColorPicker
              selected={background}
              onSelect={setBackground}
              width={panelInner - 2} // minus the panel's 1 px border on each side
            />
          </ScrollView>
        ) : (
          <>
            {/* The category tabs stay put; only the grid below scrolls. */}
            <View style={styles.panelHeader}>
              <CategoryTabs
                categories={ICON_TABS}
                selected={iconTab}
                onSelect={setIconTab}
              />
            </View>
            <OptionGrid
              key="icon"
              items={iconsForTab(iconTab)}
              selectedId={iconId}
              onSelect={setIconId}
              tileSize={tileSize}
              emptyText="No icons here yet."
              renderArt={i => (
                <Image
                  source={i.source}
                  // OpenMoji pictures have empty space around them, so they're
                  // drawn a bit bigger to look the right size.
                  style={{ width: tileSize * 0.62, height: tileSize * 0.62 }}
                  resizeMode="contain"
                />
              )}
            />
          </>
        )}
      </View>
    </View>
  );
}

// The scrolling grid of icons: a picture with its name under it.
function OptionGrid<T extends CoverIcon>({
  items,
  selectedId,
  onSelect,
  tileSize,
  emptyText,
  renderArt,
}: {
  items: T[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  tileSize: number;
  emptyText: string;
  renderArt: (item: T) => ReactNode;
}) {
  return (
    <FlatList
      data={items}
      keyExtractor={item => item.id}
      numColumns={COLUMNS}
      columnWrapperStyle={styles.gridRow}
      contentContainerStyle={styles.grid}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => {
        const selected = item.id === selectedId;
        return (
          <Pressable
            onPress={() => onSelect(item.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={item.name}
            style={({ pressed }) => [
              styles.tile,
              { width: tileSize, height: tileSize * 1.1 },
              selected && styles.tileSelected,
              pressed && styles.pressed,
            ]}
          >
            {renderArt(item)}
            {/* Long names shrink a little to fit (down to 80%) before
                being cut off with "…". */}
            <Text
              style={styles.tileName}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {item.name}
            </Text>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        <View style={styles.empty}>
          <MaterialCommunityIcons
            name="image-outline"
            size={36}
            color={colors.textSecondary}
          />
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.7,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  // Cancel and Save are plain text. The invisible padding keeps them as
  // easy to tap as the old rounded buttons.
  textButton: {
    height: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  cancelText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  saveOff: {
    opacity: 0.4,
  },
  saveText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  previewWrap: {
    alignItems: 'center',
    marginTop: 20,
  },
  previewShadow: {
    elevation: 20,
    shadowOpacity: 0.6,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 12 },
  },
  name: {
    marginTop: 8,
    marginHorizontal: PANEL_MARGIN,
  },
  switchWrap: {
    marginTop: 24,
    marginHorizontal: 40,
  },
  switchCloser: {
    marginTop: 0, // the name field already leaves room below it
  },
  panel: {
    flex: 1, // fills the rest of the screen
    marginTop: 16,
    marginHorizontal: PANEL_MARGIN,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: 'rgba(11, 7, 20, 0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  panelHeader: {
    paddingTop: 12,
    paddingHorizontal: PANEL_PADDING - 4,
  },
  colorContent: {
    flexGrow: 1, // lets the picker stretch to the panel's full height
    padding: PANEL_PADDING,
    paddingTop: PANEL_PADDING + 6,
  },
  grid: {
    padding: PANEL_PADDING,
    flexGrow: 1,
  },
  gridRow: {
    gap: GAP,
    marginBottom: GAP,
  },
  tile: {
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: colors.accent,
  },
  tileName: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 15,
    marginTop: 10,
  },
});
