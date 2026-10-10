"""Expected input failures shared by domain behavior and HTTP adapters."""


class InputError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status
        self.message = message
