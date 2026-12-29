import { setAudioModeAsync, type AudioMode } from 'expo-audio';

let isInCall = false;

async function applyAudioMode(mode: Partial<AudioMode>) {
  try {
    await setAudioModeAsync(mode);
  } catch (error) {
    // Sound still plays through the default route when the device refuses a mode.
    console.warn('[Audio] Could not change the audio mode:', error);
  }
}

/** Voice messages share the audio route with a running call, so the call keeps its own mode until it ends. */
export async function setMessageAudioMode(allowsRecording: boolean) {
  if (!isInCall) await applyAudioMode({ allowsRecording, playsInSilentMode: true });
}

export async function setCallAudioMode(isSpeakerOn: boolean) {
  isInCall = true;
  await applyAudioMode({
    allowsRecording: true,
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
    shouldRouteThroughEarpiece: !isSpeakerOn,
  });
}

/** Without this reset, everything played after a voice call would stay on the earpiece. */
export async function endCallAudioMode() {
  isInCall = false;
  await applyAudioMode({
    allowsRecording: false,
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    shouldRouteThroughEarpiece: false,
  });
}
