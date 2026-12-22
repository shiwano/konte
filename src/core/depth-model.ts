/** The ggen operation, weights and input size every point map is read with. */
export const DEPTH_OPERATION = "depth_anything3/image.geometry";
export const DEPTH_INPUT_SIZE = 896;
export const DEPTH_WEIGHTS = {
  file: "huggingface.co/shiwano/depth-anything-gguf/depth-anything-3-base-f16.gguf",
  url: "https://huggingface.co/shiwano/depth-anything-gguf/resolve/main/depth-anything-3-base-f16.gguf",
  sha256: "6aaaa3e7c0f59f0cec61d6b6d7b2c15bf845bcb2d9dbedd744fde5a20b8d54fd",
};

/** What a layout read by depth names of the model in its definition, and keys its point map by. */
export const DEPTH_MODEL = `${DEPTH_OPERATION}:${DEPTH_WEIGHTS.sha256.slice(0, 12)}@${DEPTH_INPUT_SIZE}`;
