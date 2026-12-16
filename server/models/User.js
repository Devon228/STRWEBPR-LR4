import mongoose from 'mongoose';

const emailRegex = /^\S+@\S+\.\S+$/;
const usernameRegex = /^[a-zA-Z0-9_]+$/;

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Имя пользователя обязательно'],
      unique: true,
      trim: true,
      minlength: [3, 'Имя пользователя должно быть не короче 3 символов'],
      maxlength: [30, 'Имя пользователя должно быть не длиннее 30 символов'],
      match: [usernameRegex, 'Имя пользователя может содержать только латинские буквы, цифры и _'],
    },
    email: {
      type: String,
      required: [true, 'Email обязателен'],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: [120, 'Email слишком длинный'],
      match: [emailRegex, 'Некорректный формат email'],
    },
    fullName: {
      type: String,
      trim: true,
      maxlength: [100, 'ФИО должно быть не длиннее 100 символов'],
      default: '',
    },
    passwordHash: {
      type: String,
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['user', 'admin'],
        message: 'Роль должна быть user или admin',
      },
      default: 'user',
    },
    provider: {
      type: String,
      enum: {
        values: ['local', 'google', 'github'],
        message: 'Неизвестный провайдер аутентификации',
      },
      default: 'local',
    },
    googleId: { type: String, default: null, index: true, sparse: true },
    githubId: { type: String, default: null, index: true, sparse: true },
    avatarUrl: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id,
    username: this.username,
    email: this.email,
    fullName: this.fullName,
    role: this.role,
    provider: this.provider,
    avatarUrl: this.avatarUrl,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model('User', userSchema);
