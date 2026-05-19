const nodemailer = require('nodemailer');

const sendEmail = async (to, subject, html) => {
  console.log('Attempting to send email to:', to); // Log start

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    tls: {
      rejectUnauthorized: false
    }
  });

  const mailOptions = {
    from: `"NEU Restaurant" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully!', info.response);
  } catch (error) {
    console.error('Detailed email error:', error);
    if (error.response) console.error('SMTP Response:', error.response);
    throw new Error('Failed to send email: ' + error.message);
  }
};

module.exports = sendEmail;