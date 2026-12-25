import sys
import numpy as np
from engine import MODES, load_model
mode = list(MODES)[0 if sys.argv[1]=="gpu" else 1]
model = load_model(mode)
# In-memory silence exercises runtime libraries without opening an audio source.
list(model.transcribe(np.zeros(16000, dtype=np.float32), language='en', beam_size=1)[0])
print("Inference check passed •",mode)
