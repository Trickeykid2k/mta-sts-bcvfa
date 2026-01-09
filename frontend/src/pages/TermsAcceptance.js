import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { Shield, FileText, Check } from 'lucide-react';

export default function TermsAcceptance() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [terms, setTerms] = useState(null);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    fetchTerms();
  }, []);

  const fetchTerms = async () => {
    try {
      const response = await fetch(`${API}/terms`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setTerms(data);
      }
    } catch (error) {
      console.error('Failed to fetch terms:', error);
    }
  };

  const handleAccept = async () => {
    if (!accepted) {
      toast.error('Please accept the terms and conditions');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/auth/accept-terms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          accepted: true,
          device_info: navigator.userAgent,
        }),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        updateUser(updatedUser);
        toast.success('Terms accepted');
        navigate('/dashboard', { replace: true });
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to accept terms');
      }
    } catch (error) {
      toast.error('Failed to accept terms');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-sm bg-red-600 flex items-center justify-center">
            <FileText className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-heading font-bold text-white">Terms & Conditions</h1>
            <p className="text-zinc-400 text-sm">Please review and accept to continue</p>
          </div>
        </div>

        {/* Terms Document */}
        <div className="control-card p-6 mb-6">
          <ScrollArea className="h-[400px] pr-4" data-testid="terms-content">
            {terms ? (
              <div className="text-zinc-300 text-sm whitespace-pre-wrap font-body leading-relaxed">
                {terms.content}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Notice Box */}
        <div className="control-card p-4 mb-6 border-amber-500/30 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-amber-400 font-bold text-sm mb-1">Important Notice</h3>
              <p className="text-zinc-400 text-sm">
                By accepting these terms, you acknowledge that you may receive notifications 
                from this application including staffing requests, emergency pages, and administrative 
                communications. This device will be registered for receiving such notifications.
              </p>
            </div>
          </div>
        </div>

        {/* Acceptance */}
        <div className="control-card p-6">
          <label className="flex items-start gap-3 cursor-pointer">
            <Checkbox
              data-testid="terms-checkbox"
              checked={accepted}
              onCheckedChange={setAccepted}
              className="mt-1 border-zinc-600 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
            />
            <span className="text-zinc-300 text-sm">
              I have read and agree to the Terms and Conditions. I understand that I will receive 
              notifications from this application and consent to the use of my information as described above.
            </span>
          </label>

          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleAccept}
              data-testid="accept-terms-btn"
              disabled={loading || !accepted}
              className="bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm btn-primary-glow px-8 disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Accept & Continue'}
              <Check className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>

        {/* Version Info */}
        {terms && (
          <p className="text-center text-zinc-600 text-xs font-mono mt-4">
            Version {terms.version} • Last updated: {new Date(terms.updated_at).toLocaleDateString()}
          </p>
        )}
      </div>
    </div>
  );
}
