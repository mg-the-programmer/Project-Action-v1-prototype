import os

def configuration(application):
    providers = application.providers
    return {'ai': bool(getattr(providers, 'analysisConfigured', getattr(providers, 'configured', False))), 'transcription': bool(getattr(providers, 'transcriptionConfigured', os.environ.get('ELEVENLABS_API_KEY') or os.environ.get('ELEVENLAB_API_KEY'))), 'transcriptionProvider': 'elevenlabs', 'transcriptionModel': 'scribe_v2', 'notion': application.notion.provider.configured, 'images': application.images.provider.configured, 'storage': 'supabase' if application.store.cloud else 'this-computer'}
