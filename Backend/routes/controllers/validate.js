const { z } = require('zod');

const schemas = {
  login: z.object({
    identifier: z.string().min(1, 'Identifier is required'),
    password: z.string().min(1, 'Password is required')
  }),

  register: z.object({
    name: z.string().trim().min(1, 'Name is required'),
    matric: z.string().trim().min(1, 'Matric number is required'),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    password: z.string().min(6, 'Password must be at least 6 characters')
  }),

  registerBulk: z.object({
    students: z.array(z.object({
      name: z.string().min(1),
      matric: z.string().min(1),
      email: z.string().optional().or(z.literal('')),
      password: z.string().min(6)
    })).min(1, 'At least one student is required')
  }),

  createStaff: z.object({
    name: z.string().trim().min(1, 'Name is required'),
    email: z.string().trim().email('Invalid email'),
    password: z.string().min(6, 'Password must be at least 6 characters')
  }),

  updateStudent: z.object({
    name: z.string().trim().min(1).optional(),
    email: z.string().email('Invalid email').optional().nullable()
  }).refine(data => data.name !== undefined || data.email !== undefined, {
    message: 'At least one field to update is required'
  }),

  resetPassword: z.object({
    password: z.string().min(6, 'Password must be at least 6 characters')
  }),

  changePassword: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters')
  }),

  forgotPassword: z.object({
    email: z.string().email('Valid email is required')
  }),

  createDish: z.object({
    name: z.string().trim().min(1, 'Name is required'),
    description: z.string().optional(),
    price: z.string().or(z.number()).refine(v => Number(v) > 0, 'Price must be positive'),
    category: z.string().optional(),
    stock_quantity: z.string().or(z.number()).optional(),
    low_stock_threshold: z.string().or(z.number()).optional()
  }),

  updateStock: z.object({
    stock_quantity: z.number().min(0, 'Stock cannot be negative')
  }),

  placeOrder: z.object({
    items: z.array(z.object({
      dish_id: z.number(),
      quantity: z.number().min(1),
      price_at_time: z.number()
    })).min(1, 'At least one item is required'),
    location: z.string().min(1, 'Location is required'),
    payment_method: z.enum(['wallet', 'bank_transfer']),
    total: z.number().positive('Total must be positive')
  }),

  toggleDelivered: z.object({
    delivered: z.union([z.literal(0), z.literal(1)])
  }),

  businessToggle: z.object({
    open: z.boolean()
  }),

  creditWallet: z.object({
    matric: z.string().min(1, 'Matric number is required'),
    amount: z.number().positive('Amount must be positive')
  }),

  feedback: z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().optional().nullable()
  })
};

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const messages = result.error.issues.map(e => {
      const path = e.path.length > 0 ? `${e.path.join('.')}: ` : '';
      return `${path}${e.message}`;
    }).join('; ');
    return res.status(400).json({ message: messages });
  }
  req.body = result.data;
  next();
};

module.exports = { validate, schemas };
