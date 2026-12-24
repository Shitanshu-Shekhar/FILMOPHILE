import mongoose from 'mongoose';

const authorizedChannelSchema = new mongoose.Schema(
  {
    channelId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    channelName: {
      type: String,
      required: true,
      trim: true,
    },
    handle: {
      type: String,
      default: '',
      trim: true,
    },
    channelUrl: {
      type: String,
      default: '',
    },
    thumbnailUrl: {
      type: String,
      default: '',
    },
    industry: {
      type: String,
      enum: ['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Regional', 'Punjabi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Classic', 'Mixed'],
      default: 'Mixed',
    },
    description: {
      type: String,
      default: '',
      maxlength: 600,
    },
    rightsNotes: {
      type: String,
      default: '',
      maxlength: 600,
    },
    isAuthorized: {
      type: Boolean,
      default: true,
      index: true,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

authorizedChannelSchema.index({ isAuthorized: 1, industry: 1 });

export default mongoose.model('AuthorizedChannel', authorizedChannelSchema);
