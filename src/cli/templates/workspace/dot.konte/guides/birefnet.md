# BiRefNet

A cutout is a transparent PNG at the source's size, laid over a shot with `<Image>`:

```tsx
const whaleCutout = asset("whaleCutout", adapters.ggenBirefnetMatte, { image: reference.whale });
```

## Source

- One subject on a plain backdrop. Of two people in a scene, the model keeps one and drops the other.
- Give each figure or prop its own picture, and cut each out of that.
- A moving subject is a take on a green backdrop, `<Video chromaKey>`.

## Known failures

- A thin pale outline over a dark ground — the edge keeps the source's backdrop. Redraw the source on a backdrop close in tone to the ground it lands on.
