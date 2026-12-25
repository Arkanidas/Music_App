import { useNavigation } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useToastStore } from '../store/toastStore';

type Job = {
  name: string; // what the toast is about, e.g. the playlist's name
  work: () => Promise<void>; // does the saving
  done: string; // the toast's text if it worked…
  failed: string; // …and if it didn't
};

// Saving on a page you finish or cancel (New playlist, Edit playlist, Add
// songs). It waits for the Pi, shows a toast and closes the page. If saving
// fails the page stays, so nothing is lost and you can try again.
export function useFormSave() {
  const navigation = useNavigation();
  const [saving, setSaving] = useState(false);

  // Whether the user has already left. Checked after waiting for the Pi, so
  // the page isn't closed a second time.
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true; // runs when the page is gone
    };
  }, []);

  const save = async ({ name, work, done, failed }: Job) => {
    const { showToast } = useToastStore.getState();
    Keyboard.dismiss();
    setSaving(true);
    try {
      await work();
      showToast({ name, message: done });
      if (!left.current) navigation.goBack();
    } catch {
      showToast({ name, message: failed });
      setSaving(false);
    }
  };
  return { saving, save };
}
