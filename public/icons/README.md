# Ícones

Esta pasta precisa conter **PNG**s nas resoluções referenciadas em `src/manifest.ts`:

- `icon-16.png` (16×16)
- `icon-32.png` (32×32)
- `icon-48.png` (48×48)
- `icon-128.png` (128×128)

Um placeholder mínimo (quadrado cor de accent `#2dd4bf` sobre fundo `#04090f`) funciona enquanto o branding final não é decidido.

Dica rápida pra gerar placeholders com ImageMagick:

```sh
for s in 16 32 48 128; do
  convert -size ${s}x${s} xc:'#04090f' -gravity center \
    -fill '#2dd4bf' -pointsize $((s/2)) -font Inter-Bold -annotate 0 "JF" \
    public/icons/icon-${s}.png
done
```
