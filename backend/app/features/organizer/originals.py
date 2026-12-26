"""Original audio, documents and images used by the organizer."""
import os
import re

FOLDERS = ('audio', 'originals', 'images')


def safe_original(name):
    return isinstance(name, str) and bool(re.fullmatch(r'(?:audio|originals|images)/[a-zA-Z0-9._-]+', name)) and '..' not in name


class DiskOriginals:
    def __init__(self, directory):
        self.directory = directory

    def names(self):
        return {f'{folder}/{file.name}' for folder in FOLDERS for file in (self.directory/folder).iterdir() if file.is_file()}

    def exists(self, name):
        return (self.directory/name).is_file()

    def size(self, name):
        return (self.directory/name).stat().st_size

    def read(self, name, offset=0, length=None):
        with (self.directory/name).open('rb') as source:
            source.seek(offset)
            return source.read(-1 if length is None else length)

    def write(self, name, content, *, exclusive=False):
        path = self.directory/name
        if not exclusive:
            path.write_bytes(content)
            return
        with path.open('xb') as original:
            try:
                original.write(content)
                original.flush()
                os.fsync(original.fileno())
            except BaseException:
                original.close()
                path.unlink(missing_ok=True)
                raise

    def remove(self, name):
        (self.directory/name).unlink(missing_ok=True)
