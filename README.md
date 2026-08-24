# StudyMate AI

#### Video Demo: <[ADD YOUR YOUTUBE VIDEO URL HERE](https://www.youtube.com/watch?v=U1DXBX0GslM)>

#### Description:

StudyMate AI is an AI-powered web application designed to help students with their study-abroad journey. It focuses on scholarships, universities, admissions, visas, language tests, tuition fees, living costs, and other topics related to studying abroad.

The main goal of StudyMate AI is to provide students with a single place where they can ask questions about studying abroad and receive useful and personalized guidance. Instead of being a general-purpose chatbot, StudyMate AI is specifically designed around the needs of students who are planning to study abroad.

The application can use a student's profile when answering questions where personal information is relevant. A student's profile can contain information such as their education level, field of study, academic performance, target degree, preferred countries, preferred fields, intake year, language-test information, budget, and funding preferences. This allows the AI to provide more relevant answers instead of giving the same generic response to every student.

For questions involving current or time-sensitive information, such as scholarship deadlines, eligibility requirements, tuition fees, visa requirements, or university requirements, StudyMate AI can use web search to retrieve current information. The application is designed to prefer reliable and official sources when providing this type of information.

StudyMate AI also provides a complete chat system. Users can create new conversations, continue previous conversations, load saved chats, rename chats, pin chats, unpin chats, and delete chats. Conversations are stored so that users can return to them later.

The application has a sidebar containing recent and pinned conversations. Users can pin important conversations so they can access them easily. Each pinned conversation also has a three-dot menu that allows the user to unpin the conversation. Chats can also be renamed or deleted through the chat options menu.

The backend of StudyMate AI is implemented using Flask and a database. The frontend uses HTML, CSS, and JavaScript. Markdown responses are rendered in the chat interface, and DOMPurify is used to sanitize generated content before it is displayed.

The application also includes user authentication and profile functionality. Users can register and log in, and the application supports Google authentication.

One of the main design decisions was to keep StudyMate AI focused specifically on international education rather than making it a general AI chatbot. This makes the application more useful for its intended audience because its AI instructions, profile system, search functionality, and interface are all designed around study-abroad questions.

## Features

- AI assistant specialized in studying abroad
- Scholarship guidance
- University and program guidance
- Scholarship eligibility and requirement guidance
- Scholarship deadline information
- Visa and study-permit guidance
- Language-test guidance
- Personalized responses based on the student's profile
- Web search for current information
- Relevant source links
- User registration and login
- Google authentication
- Persistent chat history
- New chat creation
- Recent chats
- Pinned chats
- Pin and unpin functionality
- Chat renaming
- Chat deletion
- Delete confirmation dialog
- Responsive sidebar for mobile devices
- Markdown-formatted AI responses
- Sanitized rendered content

## Project Structure

### `app.py`

`app.py` is the main Flask application. It contains the backend functionality of StudyMate AI, including application routes, authentication, chat functionality, database operations, profile handling, and AI-related functionality.

### `templates/`

The `templates` directory contains the HTML templates used by the Flask application.

The main chat interface contains the StudyMate AI layout, sidebar, recent chats, pinned chats, chat area, profile menu, chat options menu, and delete confirmation modal.

### `static/`

The `static` directory contains the frontend assets used by the application, including CSS and JavaScript files.

### `style.css`

`style.css` contains the styling for the StudyMate AI interface. It controls the layout, sidebar, chat interface, buttons, menus, popups, pinned chats, responsive design, and other visual elements.

### `script.js`

`script.js` controls the interactive behavior of the application on the frontend. It handles actions such as creating chats, loading conversations, sending messages, pinning and unpinning chats, renaming chats, deleting chats, and controlling different menus and interface elements.

### `test_project.py`

`test_project.py` contains automated tests written using `pytest`. The tests verify important functionality of the application.

### `requirements.txt`

`requirements.txt` contains the Python packages required to run the application. These dependencies can be installed using:

```bash
pip install -r requirements.txt