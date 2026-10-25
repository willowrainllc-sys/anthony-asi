import { useState, useRef, useCallback, useEffect } from 'react';
import { AppSettings } from '../types';
import { apiUrl, authHeaders } from '../lib/api';

export function useVoiceOutput(settings: AppSettings) {
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Stop any active audio on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    setIsLoadingAudio(false);
  }, []);

  const speakText = useCallback(
    async (text: string, messageId: string) => {
      // If currently speaking this message, toggle off
      if (speakingMessageId === messageId) {
        stopSpeaking();
        return;
      }

      stopSpeaking();
      setSpeakingMessageId(messageId);

      // Clean markdown symbols for natural speech
      const cleanedText = text
        .replace(/```[\s\S]*?```/g, ' [code snippet omitted] ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/[*#_~>]/g, '')
        .trim();

      if (!cleanedText) {
        setSpeakingMessageId(null);
        return;
      }

      // Try Gemini TTS first if configured
      if (settings.ttsProvider === 'gemini') {
        setIsLoadingAudio(true);
        try {
          const res = await fetch(apiUrl('/api/tts'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
            body: JSON.stringify({
              text: cleanedText,
              voice: settings.ttsVoice || 'Puck',
            }),
          });

          if (!res.ok) {
            throw new Error(`TTS API returned ${res.status}`);
          }

          const data = await res.json();
          if (data.audio) {
            const audioBlob = b64toBlob(data.audio, 'audio/wav');
            const audioUrl = URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            audio.playbackRate = settings.speechRate || 1.0;
            audioRef.current = audio;

            audio.onended = () => {
              setSpeakingMessageId(null);
              setIsLoadingAudio(false);
              URL.revokeObjectURL(audioUrl);
            };

            audio.onerror = () => {
              console.warn('Audio playback error, falling back to browser speech');
              fallbackToBrowserSpeech(cleanedText, messageId);
            };

            await audio.play();
            setIsLoadingAudio(false);
            return;
          }
        } catch (err) {
          console.warn('Gemini TTS failed, falling back to browser SpeechSynthesis:', err);
        }
      }

      // Browser SpeechSynthesis fallback
      fallbackToBrowserSpeech(cleanedText, messageId);
    },
    [speakingMessageId, settings, stopSpeaking]
  );

  const fallbackToBrowserSpeech = (text: string, messageId: string) => {
    setIsLoadingAudio(false);
    if (!('speechSynthesis' in window)) {
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.speechRate || 1.0;
    utterance.pitch = 0.95; // slightly lower, authoritative tone

    // Attempt to pick a smooth English voice
    const voices = window.speechSynthesis.getVoices();
    const naturalVoice = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.includes('Natural') ||
          v.name.includes('Google') ||
          v.name.includes('Daniel') ||
          v.name.includes('Alex'))
    );
    if (naturalVoice) {
      utterance.voice = naturalVoice;
    }

    utterance.onend = () => {
      setSpeakingMessageId(null);
    };

    utterance.onerror = () => {
      setSpeakingMessageId(null);
    };

    setSpeakingMessageId(messageId);
    window.speechSynthesis.speak(utterance);
  };

  return {
    speakingMessageId,
    isLoadingAudio,
    speakText,
    stopSpeaking,
  };
}

function b64toBlob(b64Data: string, contentType = '', sliceSize = 512): Blob {
  const byteCharacters = atob(b64Data);
  const byteArrays = [];

  for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
    const slice = byteCharacters.slice(offset, offset + sliceSize);
    const byteNumbers = new Array(slice.length);
    for (let i = 0; i < slice.length; i++) {
      byteNumbers[i] = slice.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    byteArrays.push(byteArray);
  }

  return new Blob(byteArrays, { type: contentType });
}
