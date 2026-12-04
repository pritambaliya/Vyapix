import mongoose from "mongoose";

const adDailyStatSchema = new mongoose.Schema(
    {
        adId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Advertisement",
            required: true,
            index: true,
        },
        dateKey: {
            type: String,
            required: true,
        },
        impressions: {
            type: Number,
            default: 0,
            min: 0,
        },
        clicks: {
            type: Number,
            default: 0,
            min: 0,
        },
        closes: {
            type: Number,
            default: 0,
            min: 0,
        },
        redisplays: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    {
        timestamps: true,
    }
);

adDailyStatSchema.index({ adId: 1, dateKey: 1 }, { unique: true });
adDailyStatSchema.index({ dateKey: 1 });

const AdDailyStat = mongoose.model("AdDailyStat", adDailyStatSchema);

export default AdDailyStat;
