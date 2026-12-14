"""Regenerate the bundled English audio from the repository root.

Install kokoro-onnx==0.6.1 and ffmpeg. Pass a directory with onnx/model.onnx
and voices/{bf_emma,bm_george}.bin from onnx-community/Kokoro-82M-v1.0-ONNX.
Only the encoded clips and their text index ship with the website.
"""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro


def prompts():
    with open('public/vocab.csv', encoding='utf-8-sig', newline='') as file:
        rows = list(csv.DictReader(file))
    for row in rows:
        yield row['tu'], 0, True
    js = """import { rooms } from './src/rooms.js';
        console.log(JSON.stringify(Object.values(rooms).flatMap(r => r.items.map(i => i[2]))));"""
    for word in json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js])):
        yield word, 0, True
    for row in rows:
        yield row['cau_vi_du'], 0, False
    with open('public/dialogues.csv', encoding='utf-8-sig', newline='') as file:
        speakers = {}
        for row in csv.DictReader(file):
            roles = speakers.setdefault((row['dia_diem'], row['unit']), [])
            if row['vai'] not in roles:
                roles.append(row['vai'])
            yield row['cau'], roles.index(row['vai']) % 2, False


# A full stop can add a voiced release after the final consonant in isolation.
# These words use a neutral ending instead of the model's sentence cadence.
NEUTRAL = {
    'balanced diet', 'conflict', 'household chores', 'public transport', 'cultural exchange',
    'carbon footprint', 'heritage', 'monument', 'ancient', 'independent', 'desk lamp',
    'stack of books', 'viewpoint', 'high-rise', 'liveable', 'methane', 'bullying', 'mug',
    'apprenticeship', 'tuition fees',
}


def pronunciation(tokenizer, text, word):
    # Spell out formulas, use the noun "delegate" and match the lesson's UK IPA.
    full_stop = word and text not in NEUTRAL
    text = text.replace('CH₄', 'C H four').replace('Viet Nam', 'Vietnam')
    text = text.replace('300,000', 'three hundred thousand').replace('’', "'")
    text = text.replace('school-leaver', 'school leaver').replace('high-rise', 'high rise')
    phonemes = tokenizer.phonemize(text + ('.' if full_stop else ''), 'en-gb')
    for old, new in [
        ('ɹˈɛkɔːd', 'ɹɪkˈɔːd'), ('ˈasiən', 'ˈɑːsiən'),
        ('dˈɛlɪɡˌeɪt', 'dˈɛlɪɡət'), ('kɹˈaft', 'kɹˈɑːft'), ('pˈas ', 'pˈɑːs '),
        ('spˈiːsiːz', 'spˈiːʃiːz'), ('ɐpɹˈɛntɪsʃˌɪp', 'əpɹˈɛntɪʃɪp'),
        ('aɪ', 'I'), ('aʊ', 'W'), ('eɪ', 'A'), ('əʊ', 'Q'), ('ɔɪ', 'Y'),
        ('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('ɐ', 'ə'), ('a', 'æ'),
    ]:
        phonemes = phonemes.replace(old, new)
    return phonemes


def main(folder):
    voices = ['bf_emma', 'bm_george']
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 3
    session = ort.InferenceSession(str(folder / 'onnx/model.onnx'), opts, providers=['CPUExecutionProvider'])
    with tempfile.TemporaryDirectory() as tmp:
        styles = Path(tmp) / 'styles.npz'
        np.savez(styles, **{v: np.fromfile(folder / f'voices/{v}.bin', np.float32).reshape(-1, 1, 256)
                            for v in voices})
        model = Kokoro.from_session(session, str(styles))
    out = Path('public/speech')
    out.mkdir(exist_ok=True)
    index = [{}, {}]
    for text, role, word in prompts():
        text = text.strip()
        sounds = pronunciation(model.tokenizer, text, word)
        speed = .9 if word else .95
        if text in NEUTRAL:
            speed = .92
        key = hashlib.sha256(f'{voices[role]} {sounds} {speed}'.encode()).hexdigest()[:16]
        index[role][text] = key
        path = out / f'{key}.mp3'
        if path.exists():
            continue
        audio, rate = model.create(sounds, voice=voices[role], speed=speed, is_phonemes=True)
        peak = np.max(np.abs(audio))
        assert np.isfinite(peak) and peak > .01 and len(audio) > .25 * rate, text
        audio = np.pad(audio * (.86 / peak), (1200, 3000))
        mp3 = subprocess.check_output([
            'ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1',
            '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '80k', '-f', 'mp3', 'pipe:1'
        ], input=audio.astype('<f4').tobytes())
        path.write_bytes(mp3)
        print(key, round(len(audio) / rate, 2), text, sounds, flush=True)
    Path('src/voice-clips.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
