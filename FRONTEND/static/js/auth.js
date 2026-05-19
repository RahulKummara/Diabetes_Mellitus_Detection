// Password strength checker
function checkPasswordStrength(password) {
    let strength = 0;
    
    // Length check
    if (password.length >= 8) strength++;
    
    // Contains lowercase
    if (/[a-z]/.test(password)) strength++;
    
    // Contains uppercase
    if (/[A-Z]/.test(password)) strength++;
    
    // Contains numbers
    if (/[0-9]/.test(password)) strength++;
    
    // Contains special characters
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    
    return strength;
}

function updatePasswordStrength(password) {
    const strengthMeter = document.getElementById('password-strength');
    if (!strengthMeter) return;
    
    const strength = checkPasswordStrength(password);
    const strengthText = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];
    const strengthColors = ['#dc3545', '#ff6b6b', '#ffc107', '#4cc9f0', '#28a745'];
    
    strengthMeter.textContent = strengthText[strength];
    strengthMeter.style.color = strengthColors[strength];
    
    // Animate the text
    strengthMeter.style.transform = 'scale(1.1)';
    setTimeout(() => {
        strengthMeter.style.transform = 'scale(1)';
    }, 200);
}

// Password visibility toggle
function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const icon = input.nextElementSibling.querySelector('i');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// Form validation for auth forms
function validateAuthForm(form) {
    const email = form.querySelector('input[type="email"]');
    const password = form.querySelector('input[type="password"]');
    const confirmPassword = form.querySelector('input[name="confirm_password"]');
    
    let isValid = true;
    
    // Email validation
    if (email && !validateEmail(email.value)) {
        showInputError(email, 'Please enter a valid email address');
        isValid = false;
    } else if (email) {
        clearInputError(email);
    }
    
    // Password validation
    if (password && password.value.length < 8) {
        showInputError(password, 'Password must be at least 8 characters long');
        isValid = false;
    } else if (password) {
        clearInputError(password);
    }
    
    // Confirm password validation
    if (confirmPassword && password && confirmPassword.value !== password.value) {
        showInputError(confirmPassword, 'Passwords do not match');
        isValid = false;
    } else if (confirmPassword) {
        clearInputError(confirmPassword);
    }
    
    return isValid;
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Password strength indicator
document.addEventListener('DOMContentLoaded', () => {
    const passwordInput = document.querySelector('input[name="password"]');
    const confirmPasswordInput = document.querySelector('input[name="confirm_password"]');
    
    if (passwordInput) {
        passwordInput.addEventListener('input', (e) => {
            updatePasswordStrength(e.target.value);
            
            // Also validate confirm password if it exists
            if (confirmPasswordInput && confirmPasswordInput.value) {
                if (e.target.value !== confirmPasswordInput.value) {
                    showInputError(confirmPasswordInput, 'Passwords do not match');
                } else {
                    clearInputError(confirmPasswordInput);
                }
            }
        });
    }
    
    // Add eye icons to password fields
    const passwordFields = document.querySelectorAll('input[type="password"]');
    passwordFields.forEach(input => {
        const wrapper = document.createElement('div');
        wrapper.style.position = 'relative';
        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);
        
        const eyeIcon = document.createElement('span');
        eyeIcon.className = 'input-icon eye-toggle';
        eyeIcon.style.position = 'absolute';
        eyeIcon.style.right = '1rem';
        eyeIcon.style.top = '50%';
        eyeIcon.style.transform = 'translateY(-50%)';
        eyeIcon.style.cursor = 'pointer';
        eyeIcon.innerHTML = '<i class="fas fa-eye"></i>';
        
        eyeIcon.addEventListener('click', () => {
            togglePasswordVisibility(input.id || input.name);
        });
        
        wrapper.appendChild(eyeIcon);
        
        // Add padding to input for the icon
        input.style.paddingRight = '3rem';
    });
});

// Auto-hide flash messages after 5 seconds
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        const flashMessages = document.querySelectorAll('.flash-message');
        flashMessages.forEach(message => {
            message.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (message.parentNode) {
                    message.remove();
                }
            }, 300);
        });
    }, 5000);
});