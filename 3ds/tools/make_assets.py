from PIL import Image, ImageDraw
import wave

icon = Image.new("RGB", (48, 48), (255, 79, 168))
d = ImageDraw.Draw(icon)
d.polygon([(8, 10), (18, 10), (24, 30), (30, 10), (40, 10), (28, 40), (20, 40)], fill=(255, 255, 255))
icon.save("icon.png")

banner = Image.new("RGB", (256, 128), (255, 79, 168))
d = ImageDraw.Draw(banner)
d.rectangle([0, 0, 256, 128], fill=(255, 79, 168))
d.polygon([(60, 20), (90, 20), (128, 96), (166, 20), (196, 20), (150, 110), (106, 110)], fill=(120, 90, 255))
d.text((70, 60), "GTA VI", fill=(255, 255, 255))
banner.save("banner.png")

w = wave.open("banner.wav", "w")
w.setnchannels(1)
w.setsampwidth(2)
w.setframerate(32000)
w.writeframes(b"\x00\x00" * 16000)
w.close()
print("assets ok")
