"""Small-memory version of intfloat/multilingual-e5-small.

Same model as before, run with onnxruntime, so PyTorch is not needed. It gives
the same search results as the original.

Most of the model is one big table with a row for each word piece. It stays on
disk (word_vectors.npy) and only the rows a question needs are read, which
keeps memory low.

Run this file once while deploying to download and prepare the model:
    python src/chatbot/embeddings.py
"""

import urllib.request
from pathlib import Path

import numpy as np
import onnxruntime as ort
import sentencepiece as spm
from langchain_core.embeddings import Embeddings

MODEL_DIR = Path(__file__).resolve().parents[2] / "models"

# Fixed versions, so the model can never change by itself.
MODEL_URL = (
    "https://huggingface.co/Xenova/multilingual-e5-small/resolve/"
    "761b726dd34fb83930e26aab4e9ac3899aa1fa78/onnx/model_fp16.onnx"
)
TOKENIZER_URL = (
    "https://huggingface.co/intfloat/multilingual-e5-small/resolve/"
    "614241f622f53c4eeff9890bdc4f31cfecc418b3/sentencepiece.bpe.model"
)

TOKENIZER_FILE = MODEL_DIR / "sentencepiece.model"
WORDS_FILE = MODEL_DIR / "word_vectors.npy"
MODEL_FILE = MODEL_DIR / "model.onnx"

MAX_TOKENS = 512


def download_model():
    """Download the model once and split the word table out of it."""
    # model.onnx is written last, so if it exists everything is ready.
    if MODEL_FILE.exists():
        return

    # Only needed here, so it never uses memory while the chatbot runs.
    import onnx

    MODEL_DIR.mkdir(exist_ok=True)
    print("Downloading the model...")
    urllib.request.urlretrieve(TOKENIZER_URL, TOKENIZER_FILE)
    full_file = MODEL_DIR / "full.onnx"
    urllib.request.urlretrieve(MODEL_URL, full_file)

    model = onnx.load(full_file)
    graph = model.graph
    table = next(
        t for t in graph.initializer if t.name == "embeddings.word_embeddings.weight"
    )
    lookup = next(n for n in graph.node if table.name in n.input)
    np.save(WORDS_FILE, onnx.numpy_helper.to_array(table))

    # The model now receives the rows directly instead of looking them up.
    graph.input.append(
        onnx.helper.make_tensor_value_info(
            "word_vectors", onnx.TensorProto.FLOAT16, ["batch", "tokens", 384]
        )
    )
    for node in graph.node:
        for i, name in enumerate(node.input):
            if name == lookup.output[0]:
                node.input[i] = "word_vectors"
    graph.node.remove(lookup)
    graph.initializer.remove(table)

    part = MODEL_DIR / "model.part"
    onnx.save(model, part)
    part.replace(MODEL_FILE)
    full_file.unlink()


class SmallE5Embeddings(Embeddings):
    def __init__(self):
        download_model()

        self.tokenizer = spm.SentencePieceProcessor(
            model_file=str(TOKENIZER_FILE)
        )

        # mmap_mode reads rows from disk instead of loading the whole table.
        self.word_vectors = np.load(WORDS_FILE, mmap_mode="r")

        # Settings that keep memory low.
        options = ort.SessionOptions()
        options.enable_cpu_mem_arena = False
        options.intra_op_num_threads = 1
        self.session = ort.InferenceSession(
            str(MODEL_FILE),
            options,
            providers=["CPUExecutionProvider"],
        )

    def _embed(self, text: str) -> list[float]:
        # The model numbers its tokens one higher than the tokenizer does:
        # 0 = start, 2 = end, 3 = unknown.
        pieces = self.tokenizer.encode(text.strip())[: MAX_TOKENS - 2]
        ids = np.array([[0, *(p + 1 if p else 3 for p in pieces), 2]], dtype=np.int64)

        output = self.session.run(
            None,
            {
                "input_ids": ids,
                "word_vectors": self.word_vectors[ids],
                "attention_mask": np.ones_like(ids),
                "token_type_ids": np.zeros_like(ids),
            },
        )[0]

        vector = output[0].mean(axis=0)
        return (vector / np.linalg.norm(vector)).tolist()

    # This model expects "passage: " before documents and "query: " before
    # questions.
    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(f"passage: {text}") for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed(f"query: {text}")


if __name__ == "__main__":
    download_model()
    print("Model is ready.")
