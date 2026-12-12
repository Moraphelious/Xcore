import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Send } from 'lucide-react';
import { reportClientError } from '../utils/clientTelemetry';

interface ErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  reportedRequestId: string | null;
  reportSent: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      reportedRequestId: null,
      reportSent: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Lỗi hiển thị giao diện',
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    const section = this.props.sectionName || 'Ứng dụng';
    void reportClientError({
      source: 'frontend',
      severity: 'fatal',
      errorCode: 'REACT_ERROR_BOUNDARY',
      message: `[${section}] ${error.message || 'Render error'}`,
      stackTrace: `${error.stack || ''}\nComponentStack:${info.componentStack || ''}`,
      routeOrUrl: window.location.pathname,
    }).then((res) => {
      if (res.requestId) {
        this.setState({ reportedRequestId: res.requestId, reportSent: true });
      }
    });
  }

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      errorMessage: '',
      reportedRequestId: null,
      reportSent: false,
    });
  };

  private handleManualSend = async (): Promise<void> => {
    const res = await reportClientError({
      source: 'user_report',
      severity: 'fatal',
      errorCode: 'BOUNDARY_USER_REPORT',
      message: `[${this.props.sectionName || 'UI'}] Người dùng báo lỗi màn hình trắng: ${this.state.errorMessage}`,
      routeOrUrl: window.location.pathname,
    });
    if (res.ok) {
      this.setState({
        reportSent: true,
        reportedRequestId: res.requestId || this.state.reportedRequestId,
      });
    }
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="surface-card error-boundary-fallback"
        role="alert"
        style={{
          padding: this.props.compact ? '1.35rem' : '2.25rem',
          margin: this.props.compact ? '0.5rem 0' : '1.5rem auto',
          maxWidth: 560,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '14px',
            background: 'hsla(356, 78%, 58%, 0.16)',
            color: 'hsl(356 85% 68%)',
            display: 'inline-grid',
            placeItems: 'center',
            marginBottom: '0.75rem',
          }}
        >
          <AlertTriangle size={24} />
        </div>
        <h2 style={{ fontSize: '1.08rem', marginBottom: '0.35rem' }}>
          Khu vực {this.props.sectionName || 'này'} vừa gặp sự cố tạm thời
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: '0.9rem' }}>
          Hệ thống đã tự động ghi nhận lỗi kỹ thuật để đội ngũ kiểm tra. Bạn có thể thử tải lại ngay mà không mất dữ liệu các mục khác.
        </p>

        {this.state.reportedRequestId && (
          <div
            className="mono"
            style={{
              fontSize: '0.76rem',
              color: 'hsl(199 92% 70%)',
              marginBottom: '0.85rem',
            }}
          >
            Mã sự cố: {this.state.reportedRequestId}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={this.handleReset}
          >
            <RefreshCw size={14} />
            Thử tải lại khu vực này
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={this.state.reportSent}
            onClick={() => void this.handleManualSend()}
          >
            <Send size={14} />
            {this.state.reportSent ? 'Đã gửi báo lỗi cho Admin' : 'Gửi báo lỗi ngay'}
          </button>
        </div>
      </div>
    );
  }
}
