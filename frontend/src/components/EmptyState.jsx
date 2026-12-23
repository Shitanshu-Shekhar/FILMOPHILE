import { Film } from 'lucide-react';

export const EmptyState = ({ title, description, actionLabel, onAction, icon: Icon = Film }) => (
  <div className="cinema-card rounded-xl p-10 text-center max-w-lg mx-auto">
    <div className="w-12 h-12 rounded-full bg-cinema-elevated border border-cinema-border flex items-center justify-center mx-auto mb-4">
      <Icon className="w-5 h-5 text-cinema-gold" />
    </div>
    <h3 className="font-serif text-2xl text-cinema-ink mb-2">{title}</h3>
    {description && <p className="text-sm text-cinema-muted leading-relaxed mb-5">{description}</p>}
    {actionLabel && onAction && (
      <button onClick={onAction} className="btn-primary px-5 py-2.5 rounded-md text-sm">
        {actionLabel}
      </button>
    )}
  </div>
);
