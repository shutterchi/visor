"""The two product logos (symbol only) for the buttons that lead to their case studies.
The colours are in assets/css/site.css (.mark), because they change when the button turns navy."""
import json, os
_here = os.path.dirname(os.path.abspath(__file__))
_rt = json.load(open(os.path.join(_here, 'relotrack-logo.json')))
_nr = json.load(open(os.path.join(_here, 'newroots-shapes.json')))
RELOTRACK = ('<svg class="mark mark--relotrack" viewBox="40 40 195 168.4" aria-hidden="true">'
             + ''.join(f'<path d="{"".join(_rt[k])}"/>' for k in ('tri', 'sq', 'ci')) + '</svg>')
NEWROOTS = f'<svg class="mark mark--newroots" viewBox="0 0 99.08 108.27" aria-hidden="true"><path d="{_nr["mark"]}"/></svg>'
