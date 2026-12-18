
from dotenv import load_dotenv
import os

from supabase import create_client, Client
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import SupabaseVectorStore

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL_FORDATABASE")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY
)

embeddings = HuggingFaceEmbeddings(
    model_name="intfloat/multilingual-e5-small",
    encode_kwargs={
        "normalize_embeddings": True,
        "prompt": "passage: "
    },
    query_encode_kwargs={
        "normalize_embeddings": True,
        "prompt": "query: "
    }
)

vectorstore = SupabaseVectorStore(
    client=supabase,
    embedding=embeddings,
    table_name="documents",
    query_name="match_documents"
)

llm = ChatGroq(
    model="openai/gpt-oss-20b",
    temperature=0.1
)


def answer_question(query,user_role):

    audience_filter = {
        "audience": [user_role.upper(), "ALL"]
    }

    # Retrieve relevant documents
    retriever = vectorstore.as_retriever(
        search_type="similarity_score_threshold",
        search_kwargs={
            "k": 3,
            "score_threshold": 0.2,
            "filter": audience_filter
        }
    )

    # Retrieve relevant documents
    retrieved_docs = retriever.invoke(query)

    if not retrieved_docs:
        return "I couldn't find relevant information in the knowledge base."

    # Extract context
    context = "\n\n".join(
        [doc.page_content for doc in retrieved_docs]
    )

    # Decide the reply script from the question itself: the model tends to
    # answer Roman Urdu in Urdu script unless told right before answering.
    uses_urdu_script = any("\u0600" <= ch <= "\u06FF" for ch in query)
    if uses_urdu_script:
        reply_script = "Write the answer in Urdu script."
    else:
        reply_script = (
            "Write the answer using ONLY English (Latin) letters. If the "
            "question is in Roman Urdu, answer in Roman Urdu written with "
            "English letters. Do not use Urdu/Arabic script."
        )

    # Create prompt
    prompt = f"""
        You are a helpful assistant for a sports management system.

        Follow these rules strictly:

        1. You may answer general sports-related questions using your
        general knowledge. Examples include:
        - How to play a sport.
        - Rules and basic techniques of a sport.
        - Sports equipment and terminology.
        - General sports facts and explanations.
        - Differences between sports.

        2. For anything related to the sports management system,
        ONLY use the information provided in the retrieved context.
        This includes:
        - Court and venue management.
        - Court booking procedures.
        - Prices, fees and payments.
        - Booking availability and schedules.
        - Tournaments and registrations.
        - User accounts, roles and permissions.
        - System features, policies and procedures.

        3. Never invent, assume, or make up information.
        If the retrieved context does not contain the answer to a
        system-related question, clearly say that you couldn't find
        the information and ask the user to contact support.

        4. Do not guess prices, timings, availability, policies,
        or any other system-specific information.

        5. If the context only partially answers a system-related
        question, provide the available information and clearly
        explain what is missing.

        6. If a question is unrelated to sports or the sports
        management system, politely explain that you can only
        help with sports-related topics and the sports management
        system.

        7. Reply in the same language and script used by the user.
        Support English, Urdu script, and Roman Urdu.
        - If the question is written in English letters but in Urdu
          words (Roman Urdu, e.g. "booking kaise karun?"), reply in
          Roman Urdu using ONLY English letters. Never switch to
          Urdu/Arabic script for a Roman Urdu question.
        - Only reply in Urdu script if the question itself is
          written in Urdu script.
        - Keep app words (booking, split booking, points, Rewards,
          checkout) in English as the user sees them in the app.

        8. Keep answers clear, helpful, accurate and easy to understand.
       

    Context:
    {context}

    Question:
    {query}

    Reply language: {reply_script}

    Answer:
    """

    # Generate answer
    response = llm.invoke(prompt)

    return response.content


if __name__ == "__main__":
    query = "What is padel?"
    answer = answer_question(query)
    print(answer)
