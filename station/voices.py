"""The station's voices: announcements in Cantonese, Putonghua and English, and what people say to each other.

  python station/voices.py <folder with the Kokoro models> <ffmpeg> yue|cmn|en [clips to redo]

Cantonese is canto-tts (Apache 2.0), the other two are Kokoro (Apache 2.0). All of it runs offline. Each
Cantonese line is said several times and the take a speech recogniser understands best is kept.
"""
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

TOOLS, FFMPEG, WHAT = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
HERE = Path(__file__).parent
RAW = HERE / "out" / "voice"
OUT = HERE.parent / "public" / "station" / "voice"
RAW.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

STOPS = {  # id: traditional, simplified, English
    "exchange": ("中環", "中环", "Central"), "stalls": ("佐敦", "佐敦", "Jordan"), "neon": ("旺角", "旺角", "Mong Kok"),
    "teahouse": ("深水埗", "深水埗", "Sham Shui Po"), "summit": ("香港大學", "香港大学", "H K U"), "seawall": ("杏花邨", "杏花邨", "Heng Fa Chuen"),
}
LINES = {
    "doors": ("請勿靠近車門。", "请不要靠近车门。", "Please stand back from the train doors."),
    "gap": ("請小心列車與月台間之空隙。", "请小心列车与站台之间的空隙。", "Please mind the gap between the train and the platform."),
    "to-central": ("往中環列車即將到達，請先讓車上乘客落車。", "开往中环的列车即将到达，请先让车上的乘客下车。", "The train to Central is arriving. Please let passengers exit first."),
    "to-tsuenwan": ("往荃灣列車即將到達，請先讓車上乘客落車。", "开往荃湾的列车即将到达，请先让车上的乘客下车。", "The train to Tsuen Wan is arriving. Please let passengers exit first."),
    **{f"next-{k}": (f"下一站，{a}。", f"下一站，{b}。", f"Next station, {c}.") for k, (a, b, c) in STOPS.items()},
}
# what passers-by say, and what to do to the one Cantonese voice (a man's, about 120 Hz): pitch, size of the mouth
WOMAN, WOMAN2, MAN, MAN2 = (1.72, 1.16), (1.85, 1.19), (0.94, 0.97), (1.14, 1.03)
TALK = {
    "excuse": ("唔該借借！", WOMAN), "eaten": ("食咗飯未呀？", MAN), "dragon": ("嘩，條龍好靚呀！", WOMAN2), "supper": ("收工未呀？一齊去食宵夜啦！", MAN2),
    "photo": ("快啲影相啦！", WOMAN), "octopus": ("你張八達通增咗值未呀？", WOMAN), "dog": ("嗰隻狗仔好得意呀！", WOMAN2), "rush": ("趕時間呀，行快啲啦！", MAN2),
    "cold": ("冷氣好凍呀！", WOMAN), "fares": ("咩話？又加價呀？", MAN), "tired": ("好攰呀，想返屋企瞓覺。", MAN), "late": ("死啦，又遲到呀！", WOMAN2),
    "yumcha": ("聽日去飲茶囉！", MAN2), "goon": ("加油呀！", WOMAN2), "tea": ("我要凍檸茶，少甜。", WOMAN), "typhoon": ("八號風球，唔使返工啦！", MAN), "thanks": ("多謝晒！三個雪糕！", MAN2),
    "sit-down": ("坐低先啦，飲咩呀？", WOMAN2), "less-sweet": ("凍檸茶，少甜，唔該！", WOMAN), "hot-bun": ("菠蘿油一個，趁熱食！", MAN),
    "neon": ("嘩，好多霓虹燈呀！", WOMAN2), "dingding": ("叮叮嚟喇！", WOMAN), "noodles": ("去食碗雲吞麵先啦！", MAN), "view": ("嘩，夜景好靚呀！", WOMAN), "windy": ("好大風呀！", MAN2), "come-on": ("快啲呀！跑呀！", WOMAN2), "sunrise": ("嘩，日出呀！", WOMAN2), "mango": ("芒果一杯，包甜！", MAN), "har-gow": ("蝦餃燒賣，啱啱蒸好！", MAN2), "hot-waffle": ("新鮮熱辣雞蛋仔！", MAN2), "iced-tea": ("凍奶茶一杯，多謝！", WOMAN), "bill": ("唔該，埋單！", MAN), "wok-hei": ("好有鑊氣呀！", WOMAN2), "win": ("食糊！", WOMAN), "goldfish": ("啲金魚好靚呀！", WOMAN2),
    "raining": ("落雨喇，快啲行啦！", WOMAN), "share": ("一齊擔遮啦！", WOMAN2), "pouring": ("嘩，落好大雨呀！", MAN),
    "merry": ("聖誕快樂呀！", WOMAN2), "lights": ("一齊去睇燈飾囉！", MAN), "packed": ("嘩，成街都係人呀！", WOMAN),
    "careful": ("小心呀！", WOMAN), "slow-down": ("喂！使唔使咁快呀？", WOMAN2), "can-drive": ("喂！你識唔識揸車㗎？", MAN), "mind-car": ("睇車呀！", MAN2),
    "bump-sorry": ("哎呀，唔好意思呀！", WOMAN), "bump-fine": ("唔緊要，唔緊要！", WOMAN2), "bump-cool": ("嘩，你件衫好有型呀！", WOMAN), "bump-okay": ("唔好意思呀，你冇事嘛？", MAN), "bump-slow": ("慢慢行啦，後生仔！", MAN2), "bump-room": ("唔使逼呀，呢度咁闊！", MAN),
    "breeze": ("海風好舒服呀！", WOMAN2),
}

# the two friends speak English
PALS = {
    "pal-late": ("There he is! Late again.", "am_michael"), "pal-minutes": ("We've been standing here for twenty minutes, man.", "am_michael"), "pal-stop": ("Wait, which stop is ours?", "am_michael"),
    "pal-icecream": ("You're buying the ice cream.", "am_puck"), "pal-jacket": ("Leather jacket? In this humidity?", "am_puck"), "pal-wake": ("Wake me up at the last stop.", "am_puck"),
    "pal-finally": ("Took you long enough. Thanks, man!", "am_michael"), "pal-best": ("Okay. You are the best.", "am_puck"),
    "pal-tram": ("We should have taken a taxi.", "am_michael"), "pal-seats": ("Best seats in the city, man.", "am_michael"), "pal-view": ("Okay. This never gets old.", "am_michael"),
    "pal-number": ("I only picked it because of the colours.", "am_puck"), "pal-screen": ("Watch the big screen until they turn for home.", "am_michael"), "race-off": ("And they're off!", "bm_george"), "race-home": ("They turn for home!", "bm_george"),
    "win-ice": ("Less Ice Please wins it!", "bm_george"), "win-tarts": ("Two Egg Tarts wins it!", "bm_george"), "win-late": ("Late Again wins it!", "bm_george"), "win-typhoon": ("Typhoon Day wins it!", "bm_george"), "win-gap": ("Mind The Gap wins it!", "bm_george"), "win-milktea": ("Milk Tea Express wins it!", "bm_george"), "win-aircon": ("Cold Air Con wins it!", "bm_george"), "win-auntie": ("Auntie Knows wins it!", "bm_george"), "win-yumcha": ("Yum Cha Sunday wins it!", "bm_george"), "win-octopus": ("Lost Octopus wins it!", "bm_george"),
    "pal-bun": ("There is no pineapple in it. I checked.", "am_michael"), "pal-set": ("I will have set B. Extra egg, please.", "am_puck"),
    "pal-steps": ("Two hundred and sixty-eight steps. Whose idea was this?", "am_puck"), "pal-dawn": ("Okay. That was worth getting up for.", "am_michael"), "pal-in": ("Nice one!", "am_michael"), "pal-three": ("From there? No way!", "am_michael"), "pal-run": ("Okay, now you are just showing off.", "am_michael"), "pal-out": ("Nobody saw that. Go again.", "am_puck"), "pal-food": ("I could eat everything on this street.", "am_puck"), "pal-luck": ("My fortune said to eat more.", "am_michael"), "pal-bump": ("Easy, man. I am on your side.", "am_michael"), "pal-bump-hair": ("Watch the hair, man.", "am_puck"),
    "pal-street": ("Every building is where it should be. I checked.", "am_michael"), "pal-drive": ("You are not driving. I have seen you drive.", "am_puck"),
    # taxi passengers, a woman and a man, each asking for any of the six
    **{f"fare-{k}-{w}": (t, v) for k, t in {
        "prices": "The old stock exchange, please. I am late for the opening bell.", "chess": "The chess table by the water, please. I feel lucky tonight.", "racing": "The big screen with the horses, please. And turn the meter on.",
        "oldfilm": "The square with the old lorry, please. My film is starting.", "lesson": "The language school, please. Class starts at seven.", "tides": "The sea wall, please. Before it floods.", "thanks": "Here is fine. Thank you!",
    }.items() for w, v in (("w", "af_heart"), ("m", "am_fenrir"))},
    "pal-noodles": ("One bowl of noodles, and then we go.", "am_puck"), "pal-hair": ("My hair did not need this wind.", "am_puck"), "pal-carry": ("Next time, you are carrying me up here.", "am_puck"),
}


def another(wav, pitch, size):
    """The same words from another throat: pitch moves the voice, size stretches its resonances."""
    import pyworld as pw

    a, rate = sf.read(wav)
    a = (a if a.ndim == 1 else a.mean(1)).astype(np.float64)
    f0, t = pw.harvest(a, rate, f0_floor=65, f0_ceil=400)
    env, air = pw.cheaptrick(a, f0, t, rate), pw.d4c(a, f0, t, rate)
    bins = np.arange(env.shape[1])
    warped = np.exp(np.array([np.interp(bins / size, bins, row) for row in np.log(env + 1e-16)]))
    out = wav.with_name(wav.stem + ".other.wav")
    b = pw.synthesize(f0 * pitch, warped, air, rate)
    sf.write(out, b / max(1e-6, np.abs(b).max()) * 0.8, rate)
    return out


def save(name, wav, voice=None):
    """Trim the silence, level it, change the voice if asked and shrink it."""
    if voice:
        wav = another(wav, *voice)
    chain = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
    chain += "loudnorm=I=-18:TP=-2,aresample=44100,apad=pad_dur=0.12"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-af", "aresample=44100," + chain, "-b:a", "56k", str(OUT / f"{name}.mp3")], check=True)


def far(a, b):
    """How many sounds apart two lines are."""
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


if WHAT == "yue":
    # say each line until a recogniser hears the right sounds in the finished clip, or the best of twelve
    from canto_hk_g2p import Pipeline
    from canto_tts import CantoTTS
    from canto_tts import quality as q
    from faster_whisper import WhisperModel

    ear, sounds = WhisperModel(q._resolve_cantonese_small(), device="cpu", compute_type="int8", cpu_threads=5), Pipeline()
    only, tts = sys.argv[4].split(",") if len(sys.argv) > 4 else None, CantoTTS()

    def spoken(s):
        return re.findall(r"[a-z]+[1-6]", sounds.convert(re.sub(r"[^\w]", "", s)))

    for key, text, voice in [(f"{k}.yue", v[0], WOMAN) for k, v in LINES.items()] + [(f"say-{k}", t, s) for k, (t, s) in TALK.items()]:
        if only and key not in only:
            continue
        best = None
        for take in range(12):
            wav = RAW / f"{key}.{take}.wav"
            tts.synthesize(text.replace("邨", "村"), str(wav), quality="duration_filter", max_attempts=2)
            save(key, wav, voice)
            got = "".join(s.text for s in ear.transcribe(str(OUT / f"{key}.mp3"), language="zh", beam_size=5)[0])
            miss = far(spoken(text), spoken(got))
            if best is None or miss < best[0]:
                best = (miss, wav, got)
            if not miss:
                break
        save(key, best[1], voice)
        print(f"{key}: {best[0]} of {len(spoken(text))} sounds missed after {take + 1} takes, heard {best[2]}", flush=True)
else:
    from kokoro_onnx import Kokoro

    if WHAT == "cmn":
        from misaki import zh

        k, g2p = Kokoro(str(TOOLS / "kokoro.onnx"), str(TOOLS / "voices.bin"), vocab_config=str(TOOLS / "config.json")), zh.ZHG2P(version="1.1")
        for key, v in LINES.items():
            ph, _ = g2p(v[1])
            a, rate = k.create(ph, voice="zf_001", speed=0.95, is_phonemes=True)
            sf.write(RAW / f"{key}.cmn.wav", a, rate)
            save(f"{key}.cmn", RAW / f"{key}.cmn.wav")
    else:
        k = Kokoro(str(TOOLS / "en.onnx"), str(TOOLS / "en.bin"))
        for key, (text, who) in PALS.items():
            if len(sys.argv) > 5 and not key.startswith(sys.argv[5]):
                continue
            a, rate = k.create(text, voice=who, speed=1.05, lang="en-us")
            sf.write(RAW / f"{key}.wav", a, rate)
            save(f"say-{key}", RAW / f"{key}.wav")
        for key, v in LINES.items() if len(sys.argv) < 5 else ():
            a, rate = k.create(v[2], voice="bf_emma", speed=0.94, lang="en-gb")
            sf.write(RAW / f"{key}.en.wav", a, rate)
            save(f"{key}.en", RAW / f"{key}.en.wav")
