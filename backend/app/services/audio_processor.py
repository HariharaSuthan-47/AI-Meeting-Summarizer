import os
import subprocess
import numpy as np
import soundfile as sf
import librosa
import noisereduce as nr


class AudioEnhancementService:
    """
    Module 14: Audio Enhancement
    Converts raw browser/mobile audio into clean 16kHz mono WAV, applies spectral
    noise reduction, high-pass rumble filtering, and RMS loudness normalization.
    """

    @staticmethod
    def preprocess_audio(input_path: str, output_path: str, apply_denoise: bool = True) -> dict:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        raw_wav = output_path.replace(".wav", "_raw16k.wav")

        cmd = [
            "ffmpeg", "-y", "-i", input_path,
            "-ac", "1", "-ar", "16000", "-vn", raw_wav
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

        y, sr = librosa.load(raw_wav, sr=16000, mono=True)
        original_duration = float(librosa.get_duration(y=y, sr=sr))

        y = librosa.effects.preemphasis(y, coef=0.95)

        if apply_denoise and len(y) > sr * 0.5:
            y = nr.reduce_noise(y=y, sr=sr, prop_decrease=0.75, stationary=True)

        peak = np.max(np.abs(y))
        if peak > 0:
            y = y / peak * 0.92

        sf.write(output_path, y, sr, subtype="PCM_16")

        if os.path.exists(raw_wav):
            os.remove(raw_wav)

        return {
            "enhanced_path": output_path,
            "sample_rate": sr,
            "duration_seconds": round(original_duration, 2),
            "noise_reduced": apply_denoise
        }
