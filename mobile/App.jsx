import React from "react";
import NativeApp from "../src/native/App.jsx";

// One game UI: this Expo (Android) entry mounts the exact same root
// component the website's /play route renders (src/App.jsx -> <NativeApp/>),
// so the Android app and the website can never drift into two different
// games again. NativeApp brings its own SafeAreaProvider, error boundary
// and account gate, and PuppyApp manages the status bar itself, so the
// entry needs no extra wrappers — and no website chrome: on Android the
// game UI is the whole screen, exactly the component /play mounts.
export default function App() {
  return <NativeApp />;
}
