export class ApiError extends Error {
    public readonly status: number;
    public readonly detail: string | undefined;

    constructor(message: string, status: number, detail?: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.detail = detail;
    }
}
