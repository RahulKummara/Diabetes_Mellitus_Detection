from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash
from flask_cors import CORS
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
import pickle
import json
import numpy as np
import pandas as pd
from datetime import datetime
import os

app = Flask(__name__)
app.secret_key = 'your-secret-key-here'  # Change this in production
CORS(app)

# Database setup
def init_db():
    conn = sqlite3.connect('diabetes.db')
    c = conn.cursor()
    
    # Users table
    c.execute('''CREATE TABLE IF NOT EXISTS users
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  username TEXT UNIQUE NOT NULL,
                  email TEXT UNIQUE NOT NULL,
                  password TEXT NOT NULL,
                  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)''')
    
    # Predictions history
    c.execute('''CREATE TABLE IF NOT EXISTS predictions
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  user_id INTEGER,
                  pregnancies INTEGER,
                  glucose REAL,
                  blood_pressure REAL,
                  skin_thickness REAL,
                  insulin REAL,
                  bmi REAL,
                  dpf REAL,
                  age INTEGER,
                  prediction INTEGER,
                  probability REAL,
                  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (user_id) REFERENCES users (id))''')
    
    conn.commit()
    conn.close()

init_db()

# Load ML model and preprocessing objects
try:
    with open('stacking_model.pkl', 'rb') as f:
        model = pickle.load(f)
    
    with open('scaler.pkl', 'rb') as f:
        scaler = pickle.load(f)
    
    # Load PowerTransformer if it exists, otherwise set to None
    try:
        with open('power_transformer.pkl', 'rb') as f:
            power_transformer = pickle.load(f)
    except FileNotFoundError:
        print("⚠️ Power Transformer not found, continuing without it")
        power_transformer = None
    
    with open('features.json', 'r') as f:
        features_list = json.load(f)
    
    print(f"✓ Model loaded successfully")
    print(f"✓ Number of features expected: {len(features_list)}")
    print(f"✓ First 10 features: {features_list[:10]}")
    
except FileNotFoundError as e:
    print(f"❌ Error loading model files: {e}")
    print("Please ensure you have these files in your project directory:")
    print("1. stacking_model.pkl")
    print("2. scaler.pkl")
    print("4. features.json")
    model = scaler = power_transformer = None
    features_list = []

# Helper functions
def get_db_connection():
    conn = sqlite3.connect('diabetes.db')
    conn.row_factory = sqlite3.Row
    return conn

# Risk factors analysis function
def get_risk_factors(data):
    """Analyze input data and identify risk factors"""
    factors = []
    
    if data['Glucose'] > 140:
        factors.append(f"High glucose level ({data['Glucose']:.1f} mg/dL)")
    elif data['Glucose'] > 100:
        factors.append(f"Elevated glucose level ({data['Glucose']:.1f} mg/dL)")
    
    if data['BMI'] > 30:
        factors.append(f"Obese BMI ({data['BMI']:.1f})")
    elif data['BMI'] > 25:
        factors.append(f"Overweight BMI ({data['BMI']:.1f})")
    
    if data['Age'] > 45:
        factors.append(f"Age above 45 ({data['Age']} years)")
    
    if data['BloodPressure'] > 80:
        factors.append(f"Elevated blood pressure ({data['BloodPressure']:.1f} mmHg)")
    
    if data['Insulin'] > 166:
        factors.append(f"High insulin level ({data['Insulin']:.1f} mu U/ml)")
    
    if data['DiabetesPedigreeFunction'] > 1.0:
        factors.append(f"Strong family history (DPF: {data['DiabetesPedigreeFunction']:.3f})")
    
    return factors if factors else ["No significant risk factors detected"]

# Routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/home')
def home():
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return redirect(url_for('prediction'))

@app.route('/dashboard')
def dashboard():
    return redirect(url_for('prediction'))

@app.route('/prediction')
def prediction():
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('prediction.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        
        conn = get_db_connection()
        user = conn.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
        conn.close()
        
        if user and check_password_hash(user['password'], password):
            session['user_id'] = user['id']
            session['username'] = user['username']
            flash('Login successful!', 'success')
            return redirect(url_for('prediction'))
        else:
            flash('Invalid username or password', 'error')
    
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        username = request.form['username']
        email = request.form['email']
        password = request.form['password']
        confirm_password = request.form['confirm_password']
        
        if password != confirm_password:
            flash('Passwords do not match', 'error')
            return redirect(url_for('register'))
        
        hashed_password = generate_password_hash(password)
        
        try:
            conn = get_db_connection()
            conn.execute('INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                        (username, email, hashed_password))
            conn.commit()
            conn.close()
            
            flash('Registration successful! Please login.', 'success')
            return redirect(url_for('login'))
        except sqlite3.IntegrityError:
            flash('Username or email already exists', 'error')
    
    return render_template('register.html')

@app.route('/logout')
def logout():
    session.clear()
    flash('You have been logged out', 'info')
    return redirect(url_for('index'))

@app.route('/about')
def about():
    return render_template('about.html')

@app.route('/comparison')
def comparison():
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('comparison.html')

@app.route('/predict', methods=['POST'])
def predict():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    
    if model is None or scaler is None:
        return jsonify({'error': 'ML model not properly loaded. Please check server logs.'}), 500
    
    try:
        # Get form data - only 8 original features
        data = request.json
        print(f"Received data: {data}")
        
        # Prepare input data with original 8 features
        input_data = {
            'Pregnancies': float(data['pregnancies']),
            'Glucose': float(data['glucose']),
            'BloodPressure': float(data['blood_pressure']),
            'SkinThickness': float(data['skin_thickness']),
            'Insulin': float(data['insulin']),
            'BMI': float(data['bmi']),
            'DiabetesPedigreeFunction': float(data['dpf']),
            'Age': float(data['age'])
        }
        
        print(f"Input data prepared: {input_data}")
        
        # Convert to DataFrame
        df_input = pd.DataFrame([input_data])
        
        # Handle zero values with median values from training
        median_values = {
            'Glucose': 117.0,
            'BloodPressure': 72.0,
            'SkinThickness': 29.0,
            'Insulin': 125.0,
            'BMI': 32.4
        }
        
        for col, median_val in median_values.items():
            if col in df_input.columns:
                df_input[col] = df_input[col].replace(0, median_val)
        
        print(f"After zero handling: {df_input.iloc[0].to_dict()}")
        
        # Feature Engineering - EXACTLY as in your simple tool
        print("Performing feature engineering...")
        
        # Polynomial features
        df_input['Glucose_Squared'] = df_input['Glucose'] ** 2
        df_input['BMI_Squared'] = df_input['BMI'] ** 2
        df_input['Age_Squared'] = df_input['Age'] ** 2
        df_input['Insulin_Squared'] = df_input['Insulin'] ** 2
        
        # Interaction features
        df_input['Glucose_BMI'] = df_input['Glucose'] * df_input['BMI'] / 1000
        df_input['Age_Glucose'] = df_input['Age'] * df_input['Glucose'] / 100
        df_input['Insulin_Glucose_Ratio'] = df_input['Insulin'] / (df_input['Glucose'] + 1)
        df_input['BP_BMI_Ratio'] = df_input['BloodPressure'] / (df_input['BMI'] + 1)
        
        # Medical composite scores
        df_input['Metabolic_Score'] = (df_input['Glucose']/140) + (df_input['BMI']/35) + (df_input['Age']/60)
        df_input['Risk_Score'] = ((df_input['Glucose'] > 140).astype(int) + 
                                 (df_input['BMI'] > 30).astype(int) + 
                                 (df_input['Age'] > 45).astype(int))
        df_input['Insulin_Resistance'] = (df_input['Glucose'] * df_input['Insulin']) / 405
        
        # Log transformations
        df_input['Log_Insulin'] = np.log1p(df_input['Insulin'])
        df_input['Log_DPF'] = np.log1p(df_input['DiabetesPedigreeFunction'])
        
        print(f"After feature engineering: {len(df_input.columns)} features created")
        
        # Check for missing features
        missing_features = [feat for feat in features_list if feat not in df_input.columns]
        if missing_features:
            print(f"⚠️ Adding missing features: {missing_features}")
            for feat in missing_features:
                df_input[feat] = 0
        
        # Reorder columns to match training
        df_input = df_input[features_list]
        
        print(f"\nFinal feature order matches: {list(df_input.columns) == features_list}")
        print(f"Shape before scaling: {df_input.shape}")
        
        # Apply PowerTransformer if available
        if power_transformer is not None:
            try:
                # Identify skewed columns that need transformation
                skewed_cols = ['Insulin', 'DiabetesPedigreeFunction', 'SkinThickness', 'Log_Insulin']
                # Only transform columns that exist in our DataFrame
                existing_skewed_cols = [col for col in skewed_cols if col in df_input.columns]
                
                if existing_skewed_cols:
                    # Apply transformation
                    df_input[existing_skewed_cols] = power_transformer.transform(df_input[existing_skewed_cols])
                    print(f"✓ Power transformation applied to: {existing_skewed_cols}")
            except Exception as e:
                print(f"⚠️ Power transformation failed: {e}")
                print("Continuing without power transformation...")
        
        # Scale features
        try:
            df_scaled = scaler.transform(df_input)
            print(f"✓ Features scaled successfully")
        except Exception as e:
            print(f"❌ Error scaling features: {e}")
            return jsonify({'error': 'Feature scaling failed'}), 400
        
        # Make prediction
        try:
            probability = model.predict_proba(df_scaled)[0][1]
            prediction = 1 if probability >= 0.5 else 0
            print(f"✓ Prediction made: {prediction} (probability: {probability:.4f})")
        except Exception as e:
            print(f"❌ Error making prediction: {e}")
            return jsonify({'error': 'Prediction failed'}), 400
        
        # Get risk factors
        risk_factors = get_risk_factors(input_data)
        print(f"Risk factors identified: {risk_factors}")
        
        # Store prediction in database
        try:
            conn = get_db_connection()
            conn.execute('''
                INSERT INTO predictions 
                (user_id, pregnancies, glucose, blood_pressure, skin_thickness, insulin, bmi, dpf, age, prediction, probability)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (session['user_id'], 
                  int(data['pregnancies']),
                  float(data['glucose']),
                  float(data['blood_pressure']),
                  float(data['skin_thickness']),
                  float(data['insulin']),
                  float(data['bmi']),
                  float(data['dpf']),
                  int(data['age']),
                  prediction,
                  float(probability)))
            conn.commit()
            conn.close()
            print("✓ Prediction saved to database")
        except Exception as e:
            print(f"⚠️ Could not save to database: {e}")
        
        # Prepare response - Only Diabetic or Non-Diabetic
        confidence = 'High' if probability > 0.7 or probability < 0.3 else 'Medium'
        response = {
    'prediction': 'Diabetic' if prediction == 1 else 'Non-Diabetic',
    'probability': round(probability * 100, 2),
    'confidence': confidence,
    'risk_factors': risk_factors
}
        
        print(f"\n✅ Final response: {response}")
        return jsonify(response)
        
    except KeyError as e:
        print(f"❌ Missing field in request: {e}")
        return jsonify({'error': f'Missing required field: {str(e)}'}), 400
    except ValueError as e:
        print(f"❌ Invalid data type: {e}")
        return jsonify({'error': f'Invalid data format: {str(e)}'}), 400
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        import traceback
        print(f"Traceback: {traceback.format_exc()}")
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 400

# Health check endpoint
@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'model_loaded': model is not None,
        'database': 'connected',
        'features_loaded': len(features_list) > 0
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)