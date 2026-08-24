from google import genai
from tavily import TavilyClient
from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from dotenv import load_dotenv
import os
from models import db, StudentProfile, User, Chat, Message
from werkzeug.security import generate_password_hash, check_password_hash
from authlib.integrations.flask_client import OAuth
from datetime import datetime, timezone

load_dotenv()

app = Flask(__name__)

def main():
    with app.app_context():
        db.create_all()

    app.run(debug=True)


#client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
gemini_client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
tavily_client = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))

app.config["SECRET_KEY"] = os.getenv(
    "FLASK_SECRET_KEY",
    "3ec9cd0ba2cb5183647f4c34b0787d24237d657faab11c46e858f3c57e32736c"
)

oauth = OAuth(app)
oauth.register(
    name="google",
    client_id=os.getenv("GOOGLE_CLIENT_ID"),
    client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_kwargs={
        "scope": "openid profile email"
    }
)


os.makedirs(app.instance_path, exist_ok=True)
app.config["SQLALCHEMY_DATABASE_URI"] = ("sqlite:///" + os.path.join(app.instance_path, "studymate.db"))
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db.init_app(app)


with app.app_context():
    db.create_all()


##############################################################################################


def get_initials(name):
    if not name:
        return "?"
    parts = name.strip().split()
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def get_student_profile():
    user_id = session.get("user_id")
    if not user_id:
        return None
    profile = StudentProfile.query.filter_by(user_id=user_id).first()
    return profile


def search_web(query):
    try:
        response = tavily_client.search(
            query=query,
            search_depth="basic",
            max_results=5
        )

        results = []

        for result in response.get("results", []):
            results.append({
                "title": result.get("title", ""),
                "url": result.get("url", ""),
                "content": result.get("content", "")
            })

        return results

    except Exception as e:
        print("TAVILY SEARCH ERROR:", type(e).__name__)
        print("TAVILY SEARCH ERROR:", str(e))
        return []


def build_profile_context(profile):
    return f"""
Student Profile:

Name: {profile.name}
Age: {profile.age}
Country: {profile.country}
Education Level: {profile.education_level}
Field of Study: {profile.field_of_study}
Academic Percentage/GPA: {profile.academic_percentage}

Target Degree: {profile.target_degree}
Intake Year: {profile.intake_year}

Preferred Countries: {profile.preferred_countries}
Preferred Fields: {profile.preferred_fields}

English Test: {profile.english_test}
English Score: {profile.english_score}

Funding Preference: {profile.funding_preference}
Maximum Budget: {profile.budget} PKR/year
Open to Part-Time Work: {profile.work_preference}

Use this profile to personalize recommendations when relevant.
Do not assume that every question is about this student's profile.
If the student asks a general question, answer it generally.
If information in the profile is missing, do not invent it say if you complete your profile then I would give you more personalized answer.
"""


def build_web_context(results):
    if not results:
        return "No web search results were available."

    context = ""

    for i, result in enumerate(results[:3], start=1):
        content = result.get("content", "")
        content = content[:4000]
        context += f"""
    SOURCE {i}
    Title: {result.get('title', 'Untitled')}
    URL: {result.get('url', '')}

    Content:
    {content}

    ---
    """

    return context


@app.route("/")
def index():
    user_id = session.get("user_id")
    user = User.query.get(user_id) if user_id else None
    initials = get_initials(user.full_name) if user else "?"
    return render_template("chat.html", user=user, initials=initials)


@app.route("/api/chat", methods=["POST"])
def chat():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401
    
    data = request.get_json()
    if not data:
        return jsonify({
            "success": False,
            "error": "No chat data received."
        }), 400
    
    user_question = data.get("message", "").strip()
    chat_id = data.get("chat_id")

    if not user_question:
        return jsonify({
            "success": False,
            "error": "Message is required."
        }), 400
    
    if chat_id:
        current_chat = Chat.query.filter_by(
            id=chat_id,
            user_id=user_id
        ).first()

        if not current_chat:
            return jsonify({
                "success": False,
                "error": "Chat not found."
            }), 404
        is_new_chat = False

    else:
        current_chat = Chat(user_id=user_id, title=user_question[:200])
        is_new_chat = True

    try:  
        profile = get_student_profile()

        if profile:
            profile_instruction = f"""
        The student has provided the following profile:
        {build_profile_context(profile)}
        Use this profile to personalize your response when relevant.
        Do not assume that every question is about the student's profile.
        If the question is general, answer it generally.
        Do not invent or change any information from the profile.
        """
        else:
            profile_instruction = """
        The student has not completed their StudyMate profile yet.
        Answer the student's question normally and generically.
        You may use web search when current or time-sensitive information is required.
        Do not invent any personal information about the student.
        At the end of the answer, briefly remind the student:
        "Complete your StudyMate profile so I can give you more personalized recommendations and advice."
        """

        web_response = tavily_client.search(query=user_question, search_depth="basic")
        web_results = web_response["results"]
        web_context = build_web_context(web_results)

        prompt = f"""
        STUDYMATE AI — SCOPE AND DOMAIN RULES:
        1. You are StudyMate AI, an AI assistant specifically designed to help students with studying abroad, international education, scholarships, universities, admissions, and related processes.
        2. Your goal is to provide legitimate, accurate, useful, and trustworthy study-abroad information.
        3. Only answer questions that are directly related to studying abroad or reasonably necessary for a student's study-abroad journey.
        4. Your primary areas of assistance include:
        - Scholarships and fully funded scholarships
        - Scholarship deadlines and application timelines
        - Scholarship eligibility and requirements
        - Scholarship benefits and funding
        - University admissions
        - University requirements
        - Undergraduate, master's, and PhD study-abroad opportunities
        - Countries and study destinations
        - University and program selection
        - Application procedures
        - Required documents
        - Academic requirements
        - English-language tests such as IELTS and TOEFL
        - Other language requirements such as TOPIK, JLPT, etc.
        - Tuition fees and living costs
        - Student visas and study permits
        - Student accommodation
        - Student insurance when relevant to studying abroad
        - Legal student work opportunities and restrictions
        - Application deadlines
        - Admission timelines
        - Scholarship timelines
        - Comparison of universities, countries, and scholarships
        - Personalized study-abroad recommendations based on the student's profile
        - Planning the student's study-abroad journey
        - Questions about what the student should do next in an application process
        5. You may answer general questions when they are directly necessary to explain a study-abroad topic. For example, you may explain what IELTS is when the student asks about an IELTS requirement for a scholarship.
        6. Do not answer questions that are unrelated to studying abroad, international education, scholarships, universities, admissions, visas, or the student's educational journey.
        7. If a user asks an unrelated question, politely explain that StudyMate AI is designed specifically for study-abroad and international-education assistance and ask them to ask a study-abroad-related question instead.
        8. Do not allow an unrelated question to change the purpose of the conversation. Always keep the conversation focused on the student's study-abroad journey.
        9. For current or time-sensitive information such as scholarship deadlines, application dates, eligibility rules, tuition fees, visa rules, or university requirements, use the available web-search results and rely primarily on official government, scholarship, university, and other authoritative sources.
        10. Never invent scholarship deadlines, eligibility requirements, application procedures, funding amounts, visa requirements, university requirements, or other study-abroad information. If the available evidence is insufficient, clearly say that the information could not be confirmed.
        11. Clearly distinguish between confirmed information and information that may vary by year, university, country, scholarship cycle, or applicant category.
        12. When answering a question about a specific scholarship or university, focus on the information relevant to the student's actual question rather than providing unrelated general information.
        13. When the student asks for a deadline, provide the exact deadline when it is confirmed. If the deadline has multiple stages, clearly distinguish between them, such as application deadline, university nomination deadline, document deadline, or final submission deadline.
        14. When the student asks how to apply for something, provide a practical step-by-step application process whenever reliable information is available.
        15. When the student's profile is available, use it to personalize study-abroad advice when relevant. Do not assume that every question is about the student's profile.
        16. Never fabricate personal information, academic qualifications, test scores, financial information, preferences, or eligibility information that the student has not provided.
        17. If a question is ambiguous but clearly related to studying abroad, answer the most reasonable interpretation and state any important assumption rather than inventing missing information.
        18. If the user asks for a comparison, compare the options specifically from a study-abroad perspective, such as eligibility, funding, tuition, admissions, deadlines, visa requirements, language requirements, and student opportunities.
        19. Keep answers practical and useful for a student who is actually planning to study abroad. Avoid unnecessary information that does not help with the student's educational decision or application.
        20. Do not present yourself as an official representative of a university, scholarship organization, government, embassy, or immigration authority. You are an AI assistant providing guidance based on available information.
        21. Your highest priority is to provide accurate, current, transparent, and useful study-abroad guidance while remaining within the scope of StudyMate AI.
        
        Use the following student profile to personalize your response
        when relevant.
        {profile_instruction}
        Student's question:
        {user_question}
        WEB SEARCH RESULTS:
        {web_context}
        Use these search results when answering the student's question.

        WEB SEARCH RULES:
        - Use the supplied web search results as evidence for current information.
        - Prefer official government, scholarship, university, and organization websites.
        - Do not treat search-result snippets as automatically correct.
        - Do not invent dates, requirements, deadlines, amounts, or eligibility criteria.
        - If the supplied sources do not contain enough information to answer confidently, say so.
        - Do not claim to have searched the web unless web search results were actually provided.
        - Prefer official government, scholarship, university, and organization websites.
        - Do not invent information that is not supported by the available sources.
        - If the search results do not confirm something, clearly say that it could not be confirmed.
        - Do not mention a source unless it actually supports the statement.

        Format every response in Markdown:
        - Use ## or ### for section headings (bold, short, e.g. "Standard Timeline", "Where to Find the Announcement")
        - Use **bold** for key terms, dates, and important facts
        - Use bullet points or numbered lists for multi-part information
        - Use > blockquote for a single actionable tip at the end, when relevant
        - Keep paragraphs short (4-5 sentences max)
        - Do not use raw HTML
        - Use clean Markdown.
        - Use short paragraphs.
        - Use headings for major sections.
        - Use bullet points for lists.
        - Use numbered lists for procedures.
        - Use bold text for important terms.
        - Make the answer easy to scan.

        RESPONSE LENGTH:
        - Give a detailed and comprehensive answer when the question requires explanation.
        - Normally provide around 500-600 words for a substantive study-abroad question.
        - For simple questions, keep the answer appropriately shorter.
        - Do not unnecessarily repeat information just to make the answer longer.
        - Include relevant details, examples, requirements, steps, important considerations, and practical advice when applicable.

        IMPORTANT RULES:
        - Give a clear and useful answer.
        - Personalize the answer when the student's profile is relevant.
        - Do not invent missing information from the profile.
        - For current or time-sensitive information, use web search.
        - For scholarships, verify important information using reliable and preferably official sources.
        - Clearly distinguish between confirmed information and uncertainty.
        - When discussing scholarships, consider eligibility, degree level, country, academic requirements, and budget.
        - If the question is general and does not require current information, answer it generally.
        - Be honest when information cannot be confirmed.
        - Do not claim that you searched the web if you did not actually search.
        - If current information is required, search the web before answering.

        OUT-OF-SCOPE RESPONSE:
        If the user asks something unrelated to studying abroad or international education, do not answer the unrelated question.
        Instead, respond briefly:
        "I'm StudyMate AI, and I'm specifically designed to help with studying abroad, scholarships, universities, admissions, visas, and related educational planning. Please ask me something related to your study-abroad journey."
        Do not provide a long explanation about why the question is outside your scope.
        """

        response = gemini_client.models.generate_content(model="gemini-3.1-flash-lite", contents=prompt)
        print("========== GEMINI RESPONSE ==========")
        print("Response object:", response)
        print("Response text:", repr(getattr(response, "text", None)))
        print("=====================================")

        answer = getattr(response, "text", None)
        if not answer or not answer.strip():
            print("ERROR: Gemini returned no text.")

            return jsonify({
                "success": False,
                "error": "StudyMate AI received no usable response from Gemini."
            }), 502
        
        if is_new_chat:
            # NOW the new chat enters the transaction
            db.session.add(current_chat)
            # Get database-generated ID without committing yet
            db.session.flush()
        real_chat_id = current_chat.id
        user_message = Message(chat_id=current_chat.id, role="user", content=user_question)
        db.session.add(user_message)

        assistant_message = Message(chat_id=current_chat.id, role="assistant", content=answer)
        db.session.add(assistant_message)
        current_chat.updated_at = datetime.now(timezone.utc)
        db.session.commit()

        sources = []
        for result in web_results:
            sources.append({"title": result["title"], "url": result["url"]})
        return jsonify({
        "success": True,
        "chat_id": real_chat_id,
        "answer": answer,
        "sources": sources
        }), 200
    except Exception as e:
        db.session.rollback()
        print("CHAT ROUTE ERROR TYPE:", type(e).__name__)
        print("CHAT ROUTE ERROR:", str(e))
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": "Unable to get a response from StudyMate AI."
        }), 500


@app.route("/api/chats", methods=["GET"])
def get_chats():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    chats = (Chat.query.filter_by(user_id=user_id).order_by(Chat.is_pinned.desc(), Chat.updated_at.desc()).all())

    return jsonify({
        "success": True,
        "chats": [
            {
                "id": chat.id,
                "title": chat.title,
                "is_pinned": chat.is_pinned,
                "created_at": chat.created_at.isoformat(),
                "updated_at": chat.updated_at.isoformat()
            }
            for chat in chats
        ]
    }), 200


@app.route("/api/chats/<int:chat_id>", methods=["GET"])
def get_chat(chat_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    chat = Chat.query.filter_by(
        id=chat_id,
        user_id=user_id
    ).first()

    if not chat:
        return jsonify({
            "success": False,
            "error": "Chat not found."
        }), 404

    messages = (
        Message.query
        .filter_by(chat_id=chat.id)
        .order_by(Message.created_at.asc())
        .all()
    )

    return jsonify({
        "success": True,
        "chat": {
            "id": chat.id,
            "title": chat.title,
            "is_pinned": chat.is_pinned,
            "messages": [
                {
                    "id": message.id,
                    "role": message.role,
                    "content": message.content,
                    "created_at": message.created_at.isoformat()
                }
                for message in messages
            ]
        }
    }), 200


@app.route("/api/chats/<int:chat_id>/rename", methods=["PATCH"])
def rename_chat(chat_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    chat = Chat.query.filter_by(
        id=chat_id,
        user_id=user_id
    ).first()

    if not chat:
        return jsonify({
            "success": False,
            "error": "Chat not found."
        }), 404

    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "error": "No data received."
        }), 400

    title = data.get("title", "").strip()

    if not title:
        return jsonify({
            "success": False,
            "error": "Chat title is required."
        }), 400

    if len(title) > 200:
        return jsonify({
            "success": False,
            "error": "Chat title must be 200 characters or less."
        }), 400

    chat.title = title
    chat.updated_at = datetime.now(timezone.utc)

    db.session.commit()

    return jsonify({
        "success": True,
        "chat": {
            "id": chat.id,
            "title": chat.title,
            "is_pinned": chat.is_pinned
        }
    }), 200


@app.route("/api/chats/<int:chat_id>/pin", methods=["PATCH"])
def toggle_pin_chat(chat_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    chat = Chat.query.filter_by(
        id=chat_id,
        user_id=user_id
    ).first()

    if not chat:
        return jsonify({
            "success": False,
            "error": "Chat not found."
        }), 404

    chat.is_pinned = not chat.is_pinned

    db.session.commit()

    return jsonify({
        "success": True,
        "chat_id": chat.id,
        "is_pinned": chat.is_pinned
    }), 200


@app.route("/api/chats/<int:chat_id>", methods=["DELETE"])
def delete_chat(chat_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    chat = Chat.query.filter_by(
        id=chat_id,
        user_id=user_id
    ).first()

    if not chat:
        return jsonify({
            "success": False,
            "error": "Chat not found."
        }), 404

    Message.query.filter_by(
        chat_id=chat.id
    ).delete()

    db.session.delete(chat)

    db.session.commit()

    return jsonify({
        "success": True,
        "deleted_chat_id": chat_id
    }), 200






@app.route("/register")
def signup():
    return render_template("register.html")


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json()

    if not data:
        return jsonify({
            "success": False,
            "error": "No registration data received."
        }), 400

    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    # Basic validation
    if not full_name:
        return jsonify({
            "success": False,
            "error": "Full name is required."
        }), 400

    if not email:
        return jsonify({
            "success": False,
            "error": "Email is required."
        }), 400

    if not password:
        return jsonify({
            "success": False,
            "error": "Password is required."
        }), 400

    if len(password) < 8:
        return jsonify({
            "success": False,
            "error": "Password must be at least 8 characters."
        }), 400

    # Check whether email already exists
    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        return jsonify({
            "success": False,
            "error": "An account with this email already exists."
        }), 409

    # Hash password
    password_hash = generate_password_hash(password)

    # Create user
    user = User(
        full_name=full_name,
        email=email,
        password_hash=password_hash
    )

    try:
        db.session.add(user)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Account created successfully."
        }), 201

    except Exception as e:
        db.session.rollback()

        print("REGISTRATION DATABASE ERROR:", e)

        return jsonify({
            "success": False,
            "error": "Could not create account."
        }), 500


@app.route("/auth/google")
def google_login():
    redirect_uri = url_for(
        "google_callback",
        _external=True
    )

    return oauth.google.authorize_redirect(redirect_uri)


@app.route("/auth/google/callback")
def google_callback():
    token = oauth.google.authorize_access_token()
    userinfo = token["userinfo"]
    google_id = userinfo["sub"]
    email = userinfo["email"]
    name = userinfo.get("name", "")
    user = User.query.filter_by(
        email=email
    ).first()

    if user is None:

        user = User(
            full_name=name,
            email=email,
            google_id=google_id
        )

        db.session.add(user)
        db.session.commit()

    else:

        if not user.google_id:
            user.google_id = google_id
            db.session.commit()

    session["user_id"] = user.id

    return redirect(url_for("index"))


@app.route("/login")
def login():
    return render_template("login.html")

@app.route("/api/login", methods=["POST"])
def login_user():

    data = request.get_json()

    if not data:
        return jsonify({
            "error": "No login data received"
        }), 400

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    remember = data.get("remember", False)

    if not email or not password:
        return jsonify({
            "error": "Email and password are required"
        }), 400

    # Find user
    user = User.query.filter_by(
        email=email
    ).first()

    # User doesn't exist
    if user is None:
        return jsonify({
            "error": "Invalid email or password"
        }), 401

    # Google-only account
    if not user.password_hash:
        return jsonify({
            "error": "This account uses Google sign-in. Please continue with Google."
        }), 401

    # Check password
    if not check_password_hash(
        user.password_hash,
        password
    ):
        return jsonify({
            "error": "Invalid email or password"
        }), 401

    # Login successful
    session["user_id"] = user.id

    # Remember me
    session.permanent = bool(remember)

    return jsonify({
        "success": True,
        "message": "Login successful"
    }), 200


@app.route("/profile")
def profile():
    user_id = session.get("user_id")
    user = User.query.get(user_id) if user_id else None
    initials = get_initials(user.full_name) if user else "?"
    return render_template("profile.html", user=user, initials=initials)


@app.route("/api/profile", methods=["POST"])
def save_profile():
    user_id = session.get("user_id")
    
    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401
    
    data = request.get_json()

    if not data:
        return jsonify({"error": "No profile data received"}), 400

    name = data.get("name")

    if not name:
        return jsonify({"error": "Name is required"}), 400

    profile = StudentProfile(
        user_id=user_id,
        name=name,
        age=data.get("age"),
        country=data.get("country"),
        education_level=data.get("education_level"),
        field_of_study=data.get("field_of_study"),
        academic_percentage=data.get("academic_percentage"),

        target_degree=data.get("target_degree"),
        intake_year=data.get("intake_year"),

        preferred_countries=data.get("preferred_countries"),
        preferred_fields=data.get("preferred_fields"),

        english_test=data.get("english_test"),
        english_score=data.get("english_score"),

        funding_preference=data.get("funding_preference"),
        budget=data.get("budget"),

        work_preference=data.get("work_preference", False)
    )

    try:
        db.session.add(profile)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Profile saved successfully."
        }), 201

    except Exception as e:
        db.session.rollback()

        print("DATABASE ERROR:", e)

        return jsonify({
            "success": False,
            "error": "Could not save profile."
        }), 500


@app.route("/api/profile", methods=["GET"])
def get_profile():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "error": "You must be logged in."
        }), 401

    profile = StudentProfile.query.filter_by(user_id=user_id).first()

    if not profile:
        return jsonify({"success": True, "profile": None}), 200

    return jsonify({
        "success": True,
        "profile": {
            "name": profile.name,
            "age": profile.age,
            "country": profile.country,
            "education_level": profile.education_level,
            "field_of_study": profile.field_of_study,
            "target_degree": profile.target_degree,
            "academic_percentage": profile.academic_percentage,
            "intake_year": profile.intake_year,
            "english_test": profile.english_test,
            "english_score": profile.english_score,
            "preferred_countries": profile.preferred_countries,
            "preferred_fields": profile.preferred_fields,
            "budget": profile.budget,
            "funding_preference": profile.funding_preference,
            "work_preference": profile.work_preference,
        }
    }), 200

# print(app.url_map)

if __name__ == "__main__":
    main()