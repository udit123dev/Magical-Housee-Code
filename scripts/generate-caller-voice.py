"""Generate the bundled original number caller from the local Piper build tool.

The model and build dependencies stay in .voice-build and are not shipped.
"""

from pathlib import Path
import argparse
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".voice-build"))
from piper import PiperVoice, SynthesisConfig

ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

def words(number):
    if number < 20:
        return ONES[number]
    return TENS[number // 10] + (" " + ONES[number % 10] if number % 10 else "")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--speaker", type=int, default=0)
    parser.add_argument("--samples", action="store_true")
    args = parser.parse_args()
    model = ROOT / ".voice-build/model/en_US-libritts-high.onnx"
    voice = PiperVoice.load(str(model))
    output = ROOT / (".voice-build/samples" if args.samples else "public/caller-voice/original")
    output.mkdir(parents=True, exist_ok=True)
    sample_speakers = range(16) if args.samples else [args.speaker]
    for speaker in sample_speakers:
      config = SynthesisConfig(speaker_id=speaker, length_scale=0.93, volume=1.0)
      numbers = [42] if args.samples else range(1, 91)
      for number in numbers:
        path = output / (f"speaker-{speaker}.wav" if args.samples else f"{number}.wav")
        with wave.open(str(path), "wb") as wav:
            voice.synthesize_wav("Number " + words(number), wav, syn_config=config)
        print(path.relative_to(ROOT), path.stat().st_size)

if __name__ == "__main__":
    main()
