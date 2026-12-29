import React, { useEffect, useState } from "react";
import Header from "./components/Header";
import AngklungStage from "./components/AngklungStage";
import Footer from "./components/Footer";
import { angklungAudio } from "./audio/angklungAudio";

function App() {
  const [activeNotes, setActiveNotes] = useState([]);
  const [audioStatus, setAudioStatus] = useState(() =>
    angklungAudio.getStatus()
  );

  useEffect(() => {
    const unsubscribe = angklungAudio.subscribe(setAudioStatus);
    angklungAudio.preload();
    return unsubscribe;
  }, []);

  return (
    <div className="studio-bg min-h-screen flex flex-col justify-between text-amber-50">
      <Header activeNotes={activeNotes} audioStatus={audioStatus} />
      <AngklungStage onActiveNotesChange={setActiveNotes} />
      <Footer />
    </div>
  );
}

export default App;
