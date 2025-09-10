// components/profile/ErrorAlert.tsx
interface ErrorAlertProps {
    message: string;
  }
  
  export const ErrorAlert = ({ message }: ErrorAlertProps) => {
    return (
      <div className="mb-6 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
        {message}
      </div>
    );
  };