import os
import pickle
import re
import sqlite3
import string
from functools import wraps
from flask import Flask, request, jsonify, render_template, session, redirect, url_for, flash
from werkzeug.security import generate_password_hash, check_password_hash
app = Flask(__name__, template_folder='templates', static_folder='static')
app.secret_key = 'spamshield-secure-key-102938'
DATABASE_PATH = 'users.db'
def get_db_connection():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn
def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'Security Analyst',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            verdict TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )
    ''')
    conn.commit()
    
    # Seed default user if database is new
    cursor.execute("SELECT id FROM users WHERE email = ?", ('analyst@spamshield.ai',))
    if not cursor.fetchone():
        hashed = generate_password_hash('password123')
        cursor.execute(
            "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
            ('analyst@spamshield.ai', hashed, 'Tier 2 Analyst')
        )
        conn.commit()
    conn.close()
# Initialize DB tables and seed data
init_db()
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            if request.is_json or request.path == '/predict':
                return jsonify({
                    'status': 'error',
                    'message': 'Authentication required. Please log in.'
                }), 401
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function
# Load the trained model and vectorizer
MODEL_PATH = 'model.pkl'
VECTORIZER_PATH = 'vectorizer.pkl'
# Predefined English Stop Words
STOP_WORDS = {
    'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', "you're", "you've", "you'll", "you'd",
    'your', 'yours', 'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', "she's", 'her', 'hers',
    'herself', 'it', "it's", 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves', 'what',
    'which', 'who', 'whom', 'this', 'that', "that'll", 'these', 'those', 'am', 'is', 'are', 'was', 'were',
    'be', 'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing', 'a', 'an', 'the',
    'and', 'but', 'if', 'or', 'because', 'as', 'until', 'while', 'of', 'at', 'by', 'for', 'with', 'about',
    'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from',
    'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here',
    'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other',
    'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can',
    'will', 'just', 'don', "don't", 'should', "should've", 'now', 'd', 'll', 'm', 'o', 're', 've', 'y', 'ain',
    'aren', "aren't", 'couldn', "couldn't", 'didn', "didn't", 'doesn', "doesn't", 'hadn', "hadn't", 'hasn',
    "hasn't", 'haven', "haven't", 'isn', "isn't", 'ma', 'mightn', "mightn't", 'mustn', "mustn't", 'needn',
    "needn't", 'shan', "shan't", 'shouldn', "shouldn't", 'wasn', "wasn't", 'weren', "weren't", 'won',
    "won't", 'wouldn', "wouldn't"
}
# Catalog of suspicious words/phrases for UI diagnostics
SUSPICIOUS_CATALOG = [
    'free', 'win', 'won', 'prize', 'gift', 'claim', 'cash', 'money', 'dollar', 'invest', 'crypto', 
    'bitcoin', 'viagra', 'cialis', 'cheap', 'prescription', 'urgent', 'suspended', 'click here', 
    'limited time', 'loan', 'refinance', 'mortgage', 'sweepstakes', 'lottery', 'millions', 'rich', 
    'casino', 'bonus', 'trade', 'inherit', 'inheritance', 'deal', 'offer', 'wholesale', 'guaranteed',
    'make money', 'passive income', 'refinance'
]
# Real-world Brand Domains mapping for spoofing detection
BRAND_DOMAINS = {
    'paypal': 'paypal.com',
    'netflix': 'netflix.com',
    'amazon': 'amazon.com',
    'google': 'google.com',
    'microsoft': 'microsoft.com',
    'apple': 'apple.com',
    'steam': 'steampowered.com',
    'facebook': 'facebook.com',
    'chase': 'chase.com',
    'bankofamerica': 'bankofamerica.com',
    'netflix': 'netflix.com'
}
def preprocess_text(text):
    """
    Applies lowercasing, punctuation removal, tokenization, and stop-word removal.
    """
    if not text:
        return ""
    text = text.lower()
    text = re.sub(f'[{re.escape(string.punctuation)}]', ' ', text)
    tokens = text.split()
    filtered_tokens = [word for word in tokens if word not in STOP_WORDS]
    return ' '.join(filtered_tokens)
# Try loading the model and vectorizer at startup
model = None
vectorizer = None
def load_ml_components():
    global model, vectorizer
    if os.path.exists(MODEL_PATH) and os.path.exists(VECTORIZER_PATH):
        try:
            with open(MODEL_PATH, 'rb') as f:
                model = pickle.load(f)
            with open(VECTORIZER_PATH, 'rb') as f:
                vectorizer = pickle.load(f)
            print("Model and vectorizer loaded successfully.")
            return True
        except Exception as e:
            print(f"Error loading model/vectorizer: {e}")
            return False
    else:
        print("Model or vectorizer file missing.")
        return False
# Initialize model loading
load_ml_components()
@app.route('/login', methods=['GET', 'POST'])
def login():
    if 'user_id' in session:
        return redirect(url_for('home'))
        
    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        password = request.form.get('password', '')
        
        if not email or not password:
            flash('Please enter both email and password.', 'error')
            return render_template('login.html', mode='login')
            
        conn = get_db_connection()
        user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        conn.close()
        
        if user and check_password_hash(user['password_hash'], password):
            session['user_id'] = user['id']
            session['user_email'] = user['email']
            session['user_role'] = user['role']
            return redirect(url_for('home'))
        else:
            flash('Invalid email or password.', 'error')
            
    return render_template('login.html', mode='login')
@app.route('/register', methods=['GET', 'POST'])
def register():
    if 'user_id' in session:
        return redirect(url_for('home'))
        
    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        password = request.form.get('password', '')
        confirm_password = request.form.get('confirm_password', '')
        role = request.form.get('role', 'Security Analyst').strip()
        
        if not email or not password or not confirm_password:
            flash('All fields are required.', 'error')
            return render_template('login.html', mode='register')
            
        if password != confirm_password:
            flash('Passwords do not match.', 'error')
            return render_template('login.html', mode='register')
            
        if len(password) < 6:
            flash('Password must be at least 6 characters long.', 'error')
            return render_template('login.html', mode='register')
            
        conn = get_db_connection()
        try:
            hashed = generate_password_hash(password)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
                (email, hashed, role)
            )
            conn.commit()
            
            user_id = cursor.lastrowid
            session['user_id'] = user_id
            session['user_email'] = email
            session['user_role'] = role
            conn.close()
            return redirect(url_for('home'))
        except sqlite3.IntegrityError:
            conn.close()
            flash('Email address already registered.', 'error')
            return render_template('login.html', mode='register')
            
    return render_template('login.html', mode='register')
@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))
@app.route('/profile')
@login_required
def profile():
    user_id = session['user_id']
    conn = get_db_connection()
    user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    
    total_scans = conn.execute("SELECT COUNT(*) FROM scans WHERE user_id = ?", (user_id,)).fetchone()[0]
    spam_scans = conn.execute("SELECT COUNT(*) FROM scans WHERE user_id = ? AND verdict = 'Spam'", (user_id,)).fetchone()[0]
    safe_scans = conn.execute("SELECT COUNT(*) FROM scans WHERE user_id = ? AND verdict = 'Not Spam'", (user_id,)).fetchone()[0]
    
    # Fetch recent scan activity (last 10 scans)
    recent_activity = conn.execute(
        "SELECT verdict, timestamp FROM scans WHERE user_id = ? ORDER BY timestamp DESC LIMIT 10", 
        (user_id,)
    ).fetchall()
    
    conn.close()
    
    return render_template(
        'profile.html',
        user=user,
        total_scans=total_scans,
        spam_scans=spam_scans,
        safe_scans=safe_scans,
        recent_activity=recent_activity
    )
@app.route('/')
@login_required
def home():
    """
    Serves the frontend interface.
    """
    return render_template('index.html')
@app.route('/predict', methods=['POST'])
@login_required
def predict():
    """
    API endpoint that accepts JSON data containing an email body and optional simulated
    security headers (sender, spf, dkim, dmarc) and returns advanced classifications.
    """
    global model, vectorizer
    
    # Reload model if it failed to load initially
    if model is None or vectorizer is None:
        if not load_ml_components():
            return jsonify({
                'status': 'error',
                'message': 'Machine learning model not loaded. Please train the model first.'
            }), 500
            
    # Get request JSON
    data = request.get_json(silent=True)
    if not data or 'email' not in data:
        return jsonify({
            'status': 'error',
            'message': 'Invalid request body. Expected JSON with an "email" field.'
        }), 400
        
    email_text = data['email'].strip()
    
    # Validation for empty text
    if not email_text:
        return jsonify({
            'status': 'error',
            'message': 'Please enter some text. The email body cannot be empty.'
        }), 400
        
    # Read optional simulated security headers
    sender = data.get('sender', '').strip()
    spf = data.get('spf', 'NONE').upper()
    dkim = data.get('dkim', 'NONE').upper()
    dmarc = data.get('dmarc', 'NONE').upper()
    
    # Normalize header inputs
    if spf not in ['PASS', 'FAIL', 'NONE']: spf = 'NONE'
    if dkim not in ['PASS', 'FAIL', 'NONE']: dkim = 'NONE'
    if dmarc not in ['PASS', 'FAIL', 'NONE']: dmarc = 'NONE'
    try:
        # 1. Text statistics calculations
        char_count = len(email_text)
        word_count = len(email_text.split())
        
        # Count links using standard URL regex
        url_pattern = r'https?://\S+|www\.\S+'
        links_found = re.findall(url_pattern, email_text)
        link_count = len(links_found)
        
        # Scan for matching suspicious keywords
        email_lower = email_text.lower()
        detected_keywords = []
        for kw in SUSPICIOUS_CATALOG:
            if kw in email_lower:
                detected_keywords.append(kw)
        
        # 2. Text preprocessing & ML prediction
        cleaned_text = preprocess_text(email_text)
        if not cleaned_text.strip():
            cleaned_text = email_lower
            
        features = vectorizer.transform([cleaned_text])
        prediction_val = int(model.predict(features)[0])
        prediction_label = "Spam" if prediction_val == 1 else "Not Spam"
        
        # Get probability distributions
        probabilities = model.predict_proba(features)[0]
        safe_prob = float(probabilities[0]) * 100
        spam_prob = float(probabilities[1]) * 100
        
        # 3. Security Gateway Rule Engine
        spoof_alert = False
        auth_warnings = []
        
        # Check authentication flags
        if spf == 'FAIL':
            auth_warnings.append("SPF fail: Sender IP is not authorized by the domain owner.")
        if dkim == 'FAIL':
            auth_warnings.append("DKIM fail: Message cryptographic signature is invalid or tampered.")
        if dmarc == 'FAIL':
            auth_warnings.append("DMARC fail: Domain alignment policy check failed.")
            
        # Impersonation / spoofing check
        sender_domain = ""
        if '@' in sender:
            sender_domain = sender.split('@')[-1].lower()
            
        if sender_domain:
            detected_brands = []
            for brand, domain in BRAND_DOMAINS.items():
                # If brand keyword is mentioned in mail or name, but domain mismatch occurs
                if brand in email_lower or brand in sender.lower():
                    if sender_domain != domain:
                        detected_brands.append(brand.capitalize())
            
            if detected_brands:
                spoof_alert = True
                brands_str = ", ".join(detected_brands)
                auth_warnings.append(f"Spoof Alert: Impersonating {brands_str} but sent from '{sender_domain}'.")
        # Security override trigger:
        # If any check fails, force spam/phishing classification
        if spf == 'FAIL' or dkim == 'FAIL' or dmarc == 'FAIL' or spoof_alert:
            prediction_label = "Spam"
            # Force high-threat probabilities
            safe_prob = min(safe_prob, 4.0)
            spam_prob = max(spam_prob, 96.0)
            confidence = spam_prob
        else:
            confidence = float(probabilities[prediction_val]) * 100
        # Record scan to history database for authenticated user
        if 'user_id' in session:
            try:
                conn = get_db_connection()
                conn.execute(
                    "INSERT INTO scans (user_id, verdict) VALUES (?, ?)",
                    (session['user_id'], prediction_label)
                )
                conn.commit()
                conn.close()
            except Exception as db_err:
                print(f"Error logging scan to database: {db_err}")
        # 4. Return stats package + security gateway metadata
        return jsonify({
            'status': 'success',
            'prediction': prediction_label,
            'confidence': round(confidence, 2),
            'spam_probability': round(spam_prob, 2),
            'safe_probability': round(safe_prob, 2),
            'suspicious_keywords': detected_keywords,
            'link_count': link_count,
            'word_count': word_count,
            'character_count': char_count,
            'original_text': email_text,
            'cleaned_text': cleaned_text,
            'security_gateway': {
                'spf_status': spf,
                'dkim_status': dkim,
                'dmarc_status': dmarc,
                'sender_address': sender,
                'spoof_alert': spoof_alert,
                'auth_warnings': auth_warnings
            }
        })
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': f'An error occurred during classification: {str(e)}'
        }), 500
if __name__ == '__main__':
    # Run server on localhost:5000
    app.run(debug=True, host='127.0.0.1', port=5000)