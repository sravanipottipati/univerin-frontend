// Keeps the text box being typed in visible above the keyboard.
// Android (Expo 54, edge-to-edge) no longer shrinks the screen when the
// keyboard opens, so a form's lower inputs end up hidden behind it.
// Use: const kb = useKeyboardAwareScroll();
//      <ScrollView ref={kb.ref} onScroll={kb.onScroll} scrollEventThrottle={16}
//        contentContainerStyle={{ paddingBottom: 40 + kb.bottomPad }} />
import { useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, TextInput } from 'react-native';

const GAP = 24; // space left between the text box and the keyboard

const focusedInput = () =>
  (TextInput.State && TextInput.State.currentlyFocusedInput && TextInput.State.currentlyFocusedInput()) || null;

export default function useKeyboardAwareScroll() {
  const ref = useRef(null);
  const offset = useRef(0);
  const [bottomPad, setBottomPad] = useState(0);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    let kbHeight = 0;
    let lastInput = null;
    let watcher = null;

    const reveal = () => {
      const input = focusedInput();
      lastInput = input;
      if (!input || !ref.current || typeof input.measureInWindow !== 'function' || !kbHeight) return;
      input.measureInWindow((x, y, w, h) => {
        const keyboardTop = Dimensions.get('window').height - kbHeight;
        const overlap = y + h + GAP - keyboardTop;
        if (overlap > 0) ref.current?.scrollTo({ y: offset.current + overlap, animated: true });
      });
    };

    const show = Keyboard.addListener(showEvt, (e) => {
      kbHeight = e?.endCoordinates?.height || 0;
      setBottomPad(kbHeight);
      // Wait a moment so the extra space exists before scrolling into it.
      setTimeout(reveal, 80);
      // Moving to another box while the keyboard stays open.
      clearInterval(watcher);
      watcher = setInterval(() => { if (focusedInput() !== lastInput) reveal(); }, 250);
    });
    const hide = Keyboard.addListener(hideEvt, () => {
      kbHeight = 0; lastInput = null; setBottomPad(0); clearInterval(watcher);
    });
    return () => { show.remove(); hide.remove(); clearInterval(watcher); };
  }, []);

  return {
    ref,
    bottomPad,
    onScroll: (e) => { offset.current = e.nativeEvent.contentOffset.y; },
  };
}
