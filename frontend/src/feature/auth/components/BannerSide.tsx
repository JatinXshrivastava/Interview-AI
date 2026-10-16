import { ArrowUpRight, AudioLines, Check, Sparkles } from "lucide-react";
import { MeshGradientBackground } from "./MeshGradientBackground";
export function BannerSide() {
    return <aside className="auth-banner" aria-label="Interview preparation with Interview AI">
        <MeshGradientBackground className="absolute inset-0" />
        <div className="banner-grid" aria-hidden="true" />
        <div className="banner-content"><span className="banner-badge"><Sparkles size={14} />YOUR AMBITION. YOUR ADVANTAGE.</span>
            <h2>Practice today.<br />Show up <span>ready.</span></h2>
            <p>A space to prepare, find your voice, and walk into your next interview with confidence.</p>
            <div className="practice-card" aria-hidden="true">
                <div className="practice-card-top"><span className="practice-icon"><AudioLines size={23} /></span><div><strong>Your next step</strong><small>Interview preparation</small></div><ArrowUpRight size={20} /></div>
                <div className="waveform">{Array.from({ length: 32 }, (_, i) => <span key={i} style={{ height: (12 + ((i * 17) % 43)) + "px" }} />)}</div>
                <div className="practice-card-bottom"><span><i />Ready when you are</span><span>Let's begin</span></div>
            </div>
            <div className="banner-benefits"><span><Check size={15} />Prepare with purpose</span><span><Check size={15} />Grow with every attempt</span></div>
        </div><p className="banner-footer">A stronger answer starts with you.</p>
    </aside>;
}
