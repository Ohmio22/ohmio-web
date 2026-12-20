import sys; sys.argv=[sys.argv[0]]
sys.path.insert(0,'/tmp/mix')
import numpy as np
from master_vestigio import read, write, lufs, low_shelf, butter, sosfiltfilt, SR
m = read('/mnt/user-data/uploads/Ohmio/audio/suno/Vestigio_v1_0e586db6.mp3', 2)
m = sosfiltfilt(butter(2, 28, "highpass", fs=SR, output="sos"), m, axis=0)
m = low_shelf(m, 90, -2.0)
I, tp = lufs(m); m *= 10 ** ((-20 - I) / 20)
I2, tp2 = lufs(m)
if tp2 > -2: m *= 10 ** ((-2 - tp2) / 20)
write(m, "/tmp/mix/web/vestigio-ligera.mp3", ["-c:a", "libmp3lame", "-q:a", "7", "-ar", "44100"])
print(lufs(m), len(m)/SR)
