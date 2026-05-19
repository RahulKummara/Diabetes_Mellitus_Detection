// DOM Elements
const menuToggle = document.querySelector('.menu-toggle');
const navMenu = document.querySelector('.nav-menu');
const flashMessages = document.querySelectorAll('.flash-message');
const predictionForm = document.querySelector('.prediction-form');
const resultContainer = document.querySelector('.result-container');

// Mobile Menu Toggle
if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
        navMenu.classList.toggle('active');
        menuToggle.innerHTML = navMenu.classList.contains('active') 
            ? '<i class="fas fa-times"></i>' 
            : '<i class="fas fa-bars"></i>';
    });
}

// Close Flash Messages
flashMessages.forEach(message => {
    const closeBtn = message.querySelector('.flash-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            message.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                message.remove();
            }, 300);
        });
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (message.parentNode) {
                message.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => {
                    message.remove();
                }, 300);
            }
        }, 5000);
    }
});

// Form Validation
function validateForm(form) {
    const inputs = form.querySelectorAll('input[required]');
    let isValid = true;
    
    inputs.forEach(input => {
        if (!input.value.trim()) {
            showInputError(input, 'This field is required');
            isValid = false;
        } else if (input.type === 'number' && parseFloat(input.value) < 0) {
            showInputError(input, 'Value must be positive');
            isValid = false;
        } else {
            clearInputError(input);
        }
    });
    
    return isValid;
}

function showInputError(input, message) {
    const formGroup = input.closest('.form-group');
    let errorDiv = formGroup.querySelector('.error-message');
    
    if (!errorDiv) {
        errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        formGroup.appendChild(errorDiv);
    }
    
    errorDiv.textContent = message;
    errorDiv.style.color = '#f72585';
    errorDiv.style.fontSize = '0.875rem';
    errorDiv.style.marginTop = '0.25rem';
    input.style.borderColor = '#f72585';
}

function clearInputError(input) {
    const formGroup = input.closest('.form-group');
    const errorDiv = formGroup.querySelector('.error-message');
    
    if (errorDiv) {
        errorDiv.remove();
    }
    
    input.style.borderColor = '#e2e8f0';
}

// Loading Overlay
function showLoading(container) {
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'loading-overlay';
    loadingDiv.innerHTML = `
        <div class="loading-spinner"></div>
        <p class="loading-text">Analyzing your health data...</p>
    `;
    
    loadingDiv.style.position = 'fixed';
    loadingDiv.style.top = '0';
    loadingDiv.style.left = '0';
    loadingDiv.style.width = '100%';
    loadingDiv.style.height = '100%';
    loadingDiv.style.background = 'rgba(255, 255, 255, 0.9)';
    loadingDiv.style.display = 'flex';
    loadingDiv.style.flexDirection = 'column';
    loadingDiv.style.alignItems = 'center';
    loadingDiv.style.justifyContent = 'center';
    loadingDiv.style.zIndex = '2000';
    
    document.body.appendChild(loadingDiv);
}

function hideLoading() {
    const loadingDiv = document.querySelector('.loading-overlay');
    if (loadingDiv) {
        loadingDiv.remove();
    }
}

// Animated Counter
function animateCounter(element, target, duration = 2000) {
    const start = 0;
    const increment = target / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            element.textContent = target.toFixed(1) + '%';
            clearInterval(timer);
        } else {
            element.textContent = current.toFixed(1) + '%';
        }
    }, 16);
}

// Prediction Form Submission
if (predictionForm) {
    predictionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (!validateForm(predictionForm)) {
            return;
        }
        
        showLoading();
        
        const formData = new FormData(predictionForm);
        const data = {};
        formData.forEach((value, key) => {
            data[key] = value;
        });
        
        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });
            
            const result = await response.json();
            
            if (response.ok) {
                displayResult(result);
            } else {
                throw new Error(result.error || 'Prediction failed');
            }
        } catch (error) {
            showError(error.message);
        } finally {
            hideLoading();
        }
    });
}

function displayResult(result) {
    if (!resultContainer) return;
    
    const isDiabetic = result.prediction === 'Diabetic';
    
    resultContainer.className = `result-container ${isDiabetic ? 'result-diabetic' : 'result-non-diabetic'}`;
    resultContainer.innerHTML = `
        <div class="result-icon">
            <i class="fas ${isDiabetic ? 'fa-exclamation-triangle' : 'fa-check-circle'}"></i>
        </div>
        <div class="result-text">${result.prediction}</div>
        <div class="result-probability" id="probability-counter">0%</div>
        <div class="result-confidence">Confidence: ${result.confidence}</div>
        
        ${result.risk_factors && result.risk_factors.length > 0 ? `
            <div class="risk-factors mt-4">
                <h5>Risk Factors Detected:</h5>
                ${result.risk_factors.map(factor => `
                    <div class="risk-factor ${factor.includes('High') ? 'risk-high' : factor.includes('Elevated') ? 'risk-medium' : 'risk-low'}">
                        <i class="fas ${factor.includes('High') ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
                        <span>${factor}</span>
                    </div>
                `).join('')}
            </div>
        ` : ''}
        
        <div class="mt-4">
            <button class="btn btn-primary" onclick="location.reload()">
                <i class="fas fa-redo"></i> Make Another Prediction
            </button>
        </div>
    `;
    
    resultContainer.style.display = 'block';
    resultContainer.scrollIntoView({ behavior: 'smooth' });
    
    // Animate the probability counter
    const counterElement = document.getElementById('probability-counter');
    animateCounter(counterElement, result.probability);
}

function showError(message) {
    if (resultContainer) {
        resultContainer.className = 'result-container result-diabetic';
        resultContainer.innerHTML = `
            <div class="result-icon">
                <i class="fas fa-times-circle"></i>
            </div>
            <div class="result-text">Error</div>
            <div class="result-probability">${message}</div>
            <div class="mt-4">
                <button class="btn btn-primary" onclick="location.reload()">
                    <i class="fas fa-redo"></i> Try Again
                </button>
            </div>
        `;
        resultContainer.style.display = 'block';
        resultContainer.scrollIntoView({ behavior: 'smooth' });
    }
}

// Charts for Comparison Page
function createAccuracyChart() {
    const ctx = document.getElementById('accuracyChart');
    if (!ctx) return;
    
    const chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['LightGBM', 'XGBoost', 'Stacking Ensemble'],
            datasets: [{
                label: 'Accuracy (%)',
                data: [96.5, 96.8, 97.2],
                backgroundColor: [
                    'rgba(67, 97, 238, 0.7)',
                    'rgba(255, 193, 7, 0.7)',
                    'rgba(40, 167, 69, 0.7)'
                ],
                borderColor: [
                    'rgba(67, 97, 238, 1)',
                    'rgba(255, 193, 7, 1)',
                    'rgba(40, 167, 69, 1)'
                ],
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// Load Prediction History
async function loadPredictionHistory() {
    try {
        const response = await fetch('/prediction-history');
        const history = await response.json();
        
        if (response.ok) {
            displayHistory(history);
        }
    } catch (error) {
        console.error('Error loading history:', error);
    }
}

function displayHistory(history) {
    const historyTable = document.querySelector('.history-table tbody');
    if (!historyTable) return;
    
    historyTable.innerHTML = history.map(item => `
        <tr>
            <td>${new Date(item.date).toLocaleDateString()}</td>
            <td><span class="badge ${item.prediction === 'Diabetic' ? 'bg-danger' : 'bg-success'}">${item.prediction}</span></td>
            <td>${item.probability}</td>
            <td>${item.glucose}</td>
            <td>${item.bmi}</td>
            <td>${item.age}</td>
        </tr>
    `).join('');
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Initialize charts on comparison page
    if (document.getElementById('accuracyChart')) {
        createAccuracyChart();
    }
    
    // Load history on dashboard
    if (document.querySelector('.history-table')) {
        loadPredictionHistory();
    }
    
    // Add animation classes
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
        card.style.animationDelay = `${index * 0.1}s`;
        card.classList.add('fade-in');
    });
});