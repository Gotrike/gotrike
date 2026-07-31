const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const validatePhoneNumber = (phone) => {
  const phoneRegex = /^(\+63|0)[0-9]{9,}$/;
  return phoneRegex.test(phone);
};

const validatePassword = (password) => {
  return password.length >= 8;
};

const validateLoginInput = (email, password) => {
  const errors = {};

  if (!email || email.trim() === '') {
    errors.email = 'Email is required';
  } else if (!validateEmail(email)) {
    errors.email = 'Invalid email format';
  }

  if (!password || password.trim() === '') {
    errors.password = 'Password is required';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

const validateRegisterInput = (data) => {
  const {
    email,
    phone,
    password,
    confirmPassword,
    firstName,
    lastName,
    role,
  } = data;

  const errors = {};

  if (!email || email.trim() === '') {
    errors.email = 'Email is required';
  } else if (!validateEmail(email)) {
    errors.email = 'Invalid email format';
  }

  if (!phone || phone.trim() === '') {
    errors.phone = 'Phone number is required';
  } else if (!validatePhoneNumber(phone)) {
    errors.phone = 'Invalid phone number format';
  }

  if (!password || password.trim() === '') {
    errors.password = 'Password is required';
  } else if (!validatePassword(password)) {
    errors.password = 'Password must be at least 8 characters long';
  }

  if (!confirmPassword || confirmPassword.trim() === '') {
    errors.confirmPassword = 'Confirm password is required';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  if (!firstName || firstName.trim() === '') {
    errors.firstName = 'First name is required';
  }

  if (!lastName || lastName.trim() === '') {
    errors.lastName = 'Last name is required';
  }

  if (!role || !['passenger', 'driver'].includes(role)) {
    errors.role = 'Invalid role';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

module.exports = {
  validateEmail,
  validatePhoneNumber,
  validatePassword,
  validateLoginInput,
  validateRegisterInput,
};
