# Long-form structure — a branch `sequence` node

Under several minutes, keep the root node a leaf (`sequence: { pleasure, shots }`).

- Give the root node `sequences[]` instead of `shots[]` — each child is an act with its own `id`, `synopsis`, `pleasure`, and body. An act's body is again `shots[]` (a leaf act) or, for a very long piece, `sequences[]` (a branch act). The act that lands the payoff states the change in its `synopsis`, like a hinge shot.
