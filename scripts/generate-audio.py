"""Generate short, harmonically rich plucked bass tones (mono PCM WAV)."""
import math
import struct
import wave
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "dist" / "audio"
out.mkdir(parents=True, exist_ok=True)
rate = 22050
length = int(rate * 1.35)
amps = (.48, .27, .17, .105, .065, .04, .025, .015)
for midi in range(23, 73):
    frequency = 440 * 2 ** ((midi - 69) / 12)
    partials = [(h, amp) for h, amp in enumerate(amps, 1) if frequency*h < rate*.45]
    samples = bytearray()
    for i in range(length):
        t = i / rate
        envelope = min(1, t/.006, (length-i)/(rate*.08))
        value = sum(amp * math.sin(2*math.pi*frequency*h*t) * math.exp(-t*(2.8+(h-1)*2.3)) for h, amp in partials)
        samples.extend(struct.pack("<h", round(max(-1, min(1, value*envelope)) * 32767)))
    with wave.open(str(out / f"{midi}.wav"), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(samples)
