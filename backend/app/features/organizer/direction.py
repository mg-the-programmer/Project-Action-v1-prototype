"""Direction and Persona changes validated inside the organizer transaction."""
from backend.app.core.errors import InputError


def directionFields(item, patch, state):
    for kind, field, default, choices in [
        ('goal', 'directionType', 'goal', ['mission',
         'goal', 'strategy', 'challenge', 'narrative']),
        ('belief', 'personaType', 'belief', ['belief', 'value', 'framework']),
    ]:
        if item['kind'] == kind:
            item.setdefault(field, default)
        else:
            item.pop(field, None)
        if field in patch:
            if item['kind'] != kind or patch[field] not in choices:
                raise InputError('Choose a Direction record type.' if kind ==
                                 'goal' else 'Choose a Persona statement type.')
            item[field] = patch[field]
    for key in ['finishCriteria', 'theme']:
        if key in patch:
            if not isinstance(patch[key], str) or len(patch[key]) > 20000:
                raise InputError('Direction finish criteria and Persona themes must be text.')
            item[key] = patch[key].strip()
    for key in ['goalIds', 'directionIds']:
        if key not in patch:
            continue
        values = patch[key]

        def eligible(value):
            return isinstance(value, str) and value != item['id'] and any(
                target['id'] == value and target['kind'] == 'goal' and target['status'] == 'confirmed'
                and not target.get('hidden') and (key != 'goalIds' or target.get('directionType', 'goal') == 'goal')
                for target in state['items'])
        if not isinstance(values, list) or not all(eligible(value) for value in values):
            raise InputError('Choose confirmed Direction goals.' if key ==
                             'goalIds' else 'Choose confirmed Direction records.')
        item[key] = list(dict.fromkeys(values))


direction_fields = directionFields
