# python3 post49.py <fav|bulk> <srcdir> <dstdir> ids...  – nur die erste Hälfte der gerenderten Bilder, hin und zurück mit Halt an beiden Enden
import sys, os, shutil, glob
sys.path.insert(0, '/tmp/claude-0/s/195161051944/scratchpad/ex3d')
import post2
mode, src, dst = sys.argv[1:4]; ids = sys.argv[4:]
PP = {'reverse-pec': 13}
tmp = '/tmp/claude-0/s/195161051944/scratchpad/ex3d/_p49'; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
post2.END = 700 if mode == 'fav' else 600; post2.MID = 85 if mode == 'fav' else 130
tot = 0
for i in ids:
    n = PP.get(i, 12)
    if mode == 'bulk':
        for p in glob.glob(f'{src}/{i}_*.png'): shutil.copy(p, tmp)
    else:
        for f in range(n):
            p = f'{src}/{i}_{f}.png'
            if not os.path.exists(p): print('FEHLT', i, f); break
            shutil.copy(p, f'{tmp}/{i}_{f}.png')
    tot += post2.run(tmp, dst, [i])
print('KB', tot // 1024)
