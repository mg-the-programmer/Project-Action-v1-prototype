import os

def configuration(application):
    providers = application.providers
    return {'ai': bool(getattr(providers, 'analysisConfigured', getattr(providers, 'configured', False))), 'transcription': bool(getattr(providers, 'transcriptionConfigured', os.environ.get('OPENAI_API_KEY'))), 'transcriptionProvider': 'openai-compatible', 'transcriptionModel': 'whisper-1', 'notion': application.notion.provider.configured, 'images': application.images.provider.configured, 'storage': 'this-computer'}
