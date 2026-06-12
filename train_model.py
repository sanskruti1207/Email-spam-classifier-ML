import os
import pickle
import re
import string
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB

# Define English Stop Words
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

def preprocess_text(text):
    """
    Applies lowercasing, punctuation removal, tokenization, and stop-word removal.
    """
    if not text:
        return ""
    # Lowercasing
    text = text.lower()
    # Removing punctuation (replace with space to avoid merging words)
    text = re.sub(f'[{re.escape(string.punctuation)}]', ' ', text)
    # Tokenization
    tokens = text.split()
    # Stop-word removal
    filtered_tokens = [word for word in tokens if word not in STOP_WORDS]
    # Rejoin tokens
    return ' '.join(filtered_tokens)

# Dataset containing representative emails
# 1 = Spam, 0 = Not Spam (Ham)
dataset = [
    # Spam Examples
    ("Congratulations! You have won a free iPhone. Click here to claim your prize.", 1),
    ("URGENT: Your account has been suspended. Please click this link to verify your identity and restore access.", 1),
    ("Get cheap meds online now! Viagra, Cialis, and more without prescription. Order today!", 1),
    ("Guaranteed returns of 500% weekly! Invest in bitcoin now. Contact us at info@crypto.com", 1),
    ("Dear winner, you have been selected for a cash prize of $1,000,000. Reply with your details.", 1),
    ("Act fast! Special discount on home loans. Low interest rates for a limited time.", 1),
    ("Earn $5000 a day from home. No experience needed. Click here to apply.", 1),
    ("Get rich quick schemes! Click here to make millions in a week!", 1),
    ("Free spins! Sign up now and get 100 free spins on casino slot machines.", 1),
    ("Your package delivery failed. Please pay $2.50 to reschedule delivery by clicking this link.", 1),
    ("Lose weight fast! Try our new organic diet pills and see results in 3 days. Order now!", 1),
    ("Exclusive offer: Refinance your mortgage at the lowest interest rates ever. Check eligibility.", 1),
    ("Get your free gift card now! Complete a quick survey to claim your $500 Walmart gift card.", 1),
    ("Double your cash overnight! Join our guaranteed trade program. Spots are limited.", 1),
    ("Hot singles in your area want to meet you! Click here to browse profiles.", 1),
    ("Buy cheap luxury watches online. Rolex, Omega, Cartier. Huge savings!", 1),
    ("Important security alert: We detected a suspicious login to your bank account. Reset your password here.", 1),
    ("Congratulations! You've been chosen for an exclusive reward. Click to reveal.", 1),
    ("Work from home part-time and earn passive income. Daily payouts. Join today.", 1),
    ("Lowest price guaranteed! Buy wholesale electronics. Free shipping on all orders.", 1),
    ("Make money online easily. Become a secret shopper. Sign up today and get paid weekly.", 1),
    ("Special promotion! Buy 1 get 1 free on all designer shoes. Click to view catalog.", 1),
    ("Claim your inheritance! Mr. John from Nigeria left you $5M. Email us for transfer.", 1),
    ("Reduce your debt by 50% today! Free consultation. No upfront fees.", 1),
    ("Unlock premium access for free. Watch all movies and TV shows without ads.", 1),
    ("Get pre-approved for a high-limit credit card. No credit check required. Apply now.", 1),
    ("Earn cash back on every purchase. Apply for the Gold Card today and get a $200 bonus.", 1),
    ("Congratulations, your email address won the national sweepstakes. Contact agent to claim.", 1),
    ("Unsecured personal loans up to $50,000. Low APR. Cash in 24 hours.", 1),
    ("Improve your SEO rankings overnight. Guaranteed traffic boost. Contact us for a quote.", 1),
    
    # Ham (Not Spam) Examples
    ("Hello, please find the meeting agenda attached for tomorrow.", 0),
    ("Hi team, just a reminder that the weekly report is due by 5 PM today.", 0),
    ("Can we schedule a call for Thursday at 2 PM to discuss the new project design?", 0),
    ("Thanks for the feedback. I will update the slides and send them over shortly.", 0),
    ("Hey, are we still on for lunch today at the usual spot?", 0),
    ("Please review the draft contract and let me know if you have any comments.", 0),
    ("Dear Professor, could you please clarify the homework requirements for Question 3?", 0),
    ("Here is the receipt for your recent subscription renewal. Thank you for your business.", 0),
    ("Hi Mom, I'm heading home now. See you for dinner around 7 PM.", 0),
    ("The design mockup looks great! Let's proceed with the implementation phase.", 0),
    ("Dear Candidate, thank you for applying. We would like to schedule a technical interview.", 0),
    ("Can you please send me the contact details of the vendor we used last month?", 0),
    ("Your package has been shipped and will arrive on Friday. Tracking number: 123456789.", 0),
    ("Hi Sarah, happy birthday! Hope you have a wonderful day.", 0),
    ("Let's reschedule our coffee meetup to next week. I have a tight deadline this week.", 0),
    ("Attached is the invoice for the consulting services rendered in May.", 0),
    ("Good morning, here is the updated list of action items from yesterday's meeting.", 0),
    ("Hi David, could you help me debug this Python code? I keep getting an import error.", 0),
    ("Your appointment with Dr. Smith is confirmed for tomorrow at 10:00 AM.", 0),
    ("The team is hosting a farewell party for Lisa on Friday afternoon. Hope you can make it.", 0),
    ("Please find the source code repository link below for your reference.", 0),
    ("Hi team, please note the change in meeting room for our standup. We are in Room 4B.", 0),
    ("Hello, I am writing to confirm my attendance at the upcoming developer conference.", 0),
    ("Hey, do you have the spreadsheet with the Q3 marketing budget?", 0),
    ("Thanks for hosting us last night. The dinner was absolutely delicious!", 0),
    ("The project launch has been scheduled for next Monday. Let's make sure everything is ready.", 0),
    ("Can you review the pull request I opened this morning? It contains the login fixes.", 0),
    ("Hi, just wanted to let you know that the server maintenance is complete.", 0),
    ("Please submit your timesheet by the end of the day. Thanks!", 0),
    ("Hello, the customer support team resolved your issue. Let us know if you need more help.", 0),
]

def train():
    print("Preprocessing dataset...")
    # Extract texts and labels
    texts = [item[0] for item in dataset]
    labels = [item[1] for item in dataset]
    
    # Preprocess all texts
    cleaned_texts = [preprocess_text(text) for text in texts]
    
    print("Vectorizing text using TF-IDF...")
    # Initialize TF-IDF Vectorizer
    vectorizer = TfidfVectorizer()
    X = vectorizer.fit_transform(cleaned_texts)
    y = labels
    
    print("Training Multinomial Naive Bayes model...")
    # Initialize and train Naive Bayes Classifier
    model = MultinomialNB()
    model.fit(X, y)
    
    # Save the trained model and vectorizer to pickle files
    print("Saving vectorizer to 'vectorizer.pkl'...")
    with open('vectorizer.pkl', 'wb') as f:
        pickle.dump(vectorizer, f)
        
    print("Saving model to 'model.pkl'...")
    with open('model.pkl', 'wb') as f:
        pickle.dump(model, f)
        
    print("Model and vectorizer saved successfully!")
    
    # Simple self-test
    print("\n--- Running self-tests ---")
    test_emails = [
        "Congratulations! You have won a free iPhone. Click here to claim your prize.",
        "Hello, please find the meeting agenda attached for tomorrow."
    ]
    for email in test_emails:
        cleaned = preprocess_text(email)
        features = vectorizer.transform([cleaned])
        pred = model.predict(features)[0]
        prob = model.predict_proba(features)[0]
        label = "Spam" if pred == 1 else "Not Spam"
        confidence = prob[pred] * 100
        print(f"Input: '{email}'")
        print(f"Prediction: {label} (Confidence: {confidence:.2f}%)\n")

if __name__ == '__main__':
    train()
