

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  matric VARCHAR(50) UNIQUE,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('student', 'staff', 'owner') DEFAULT 'student',
  role ENUM('student', 'staff', 'owner') DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE wallet (
  user_id INT PRIMARY KEY,
  balance DECIMAL(10,2) DEFAULT 5000.00,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE dishes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  price DECIMAL(8,2) NOT NULL,
  image_url VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  total DECIMAL(10,2),
  location ENUM('restaurant', 'hostel'),
  delivery_fee DECIMAL(8,2) DEFAULT 0,
  payment_method ENUM('wallet', 'bank_transfer'),
  status ENUM('pending', 'paid', 'processing', 'completed') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT,
  dish_id INT,
  quantity INT,
  price_at_time DECIMAL(8,2),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (dish_id) REFERENCES dishes(id)
);

CREATE TABLE feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  rating INT CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE wallet_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  type ENUM('topup', 'payment'),
  amount DECIMAL(10,2),
  description VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Insert default owner and staff
INSERT INTO users (name, email, password, role) VALUES
('Restaurant Owner', 'owner@restaurant.com', '$2a$10$examplehashedpassword', 'owner'),
('Staff Member', 'staff@restaurant.com', '$2a$10$examplehashedpassword', 'staff');


-- Owner
INSERT INTO users (name, email, password, role) 
VALUES ('Owner', 'owner@restaurant.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner');

-- Staff
INSERT INTO users (name, email, password, role) 
VALUES ('Staff', 'staff@restaurant.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'staff');

-- Student
INSERT INTO users (name, matric, email, password, role) 
VALUES ('Test Student', 'SCI/2021/0001', 'student@test.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student');

-- Create wallet entries
INSERT INTO wallet (user_id, balance) SELECT id, 5000.00 FROM users;



-- Clear old test users if they exist
DELETE FROM wallet WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@restaurant.com' OR email = 'student@test.com');
DELETE FROM users WHERE email LIKE '%@restaurant.com' OR email = 'student@test.com';

-- Insert fresh test users with known password "password"
INSERT INTO users (name, email, password, role) VALUES
('Restaurant Owner', 'owner@restaurant.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner'),
('Staff Member', 'staff@restaurant.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'staff'),
('Test Student', 'student@test.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student');

-- Create wallet entries
INSERT INTO wallet (user_id, balance) 
SELECT id, 5000.00 FROM users WHERE email IN ('owner@restaurant.com', 'staff@restaurant.com', 'student@test.com');