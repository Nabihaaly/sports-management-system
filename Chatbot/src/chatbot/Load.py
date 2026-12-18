
import os
from dotenv import load_dotenv
from supabase import create_client, Client

from langchain_community.document_loaders import (
    TextLoader,
    DirectoryLoader
)
from langchain_text_splitters import MarkdownHeaderTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import SupabaseVectorStore

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL_FORDATABASE")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY
)

def load_and_store_documents():

    dir_loader = DirectoryLoader(
        "../../knowledge-base",
        glob="**/*.md",
        loader_cls=TextLoader,
        loader_kwargs={"encoding": "utf-8"},
        show_progress=False
    )

    documents = dir_loader.load()

    headers_to_split_on = [
        ("##", "Header"),
    ]

    text_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=headers_to_split_on
    )

    chunks = []

    for doc in documents:
        document_chunks = text_splitter.split_text(doc.page_content)

        source = doc.metadata.get("source", "").replace("\\", "/").lower()
        folders = source.split("/")

        if "owner" in folders:
            audience = "OWNER"
        elif "player" in folders:
            audience = "PLAYER"
        else:
            audience = "ALL"

        for chunk in document_chunks:
            chunk.metadata.update(doc.metadata)
            chunk.metadata["audience"] = audience
            

        chunks.extend(document_chunks)

    embeddings = HuggingFaceEmbeddings(
        model_name="intfloat/multilingual-e5-small",
        encode_kwargs={
            "normalize_embeddings": True,
            "prompt": "passage: "
        }
    )

    vectorstore = SupabaseVectorStore.from_documents(
        documents=chunks,
        embedding=embeddings,
        client=supabase,
        table_name="documents",
        query_name="match_documents"
    )

    print(f"Inserted {len(chunks)} chunks into Supabase.")

if __name__ == "__main__":
    load_and_store_documents()
