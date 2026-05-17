from odoo import models, api, fields


class AccountCard(models.Model):
    _inherit = ["account.card", "pos.load.mixin"]

    available_in_pos = fields.Boolean(
        string='Available in POS',
        help='Check if you want this card can be used in the Point of Sale.',
        default=False
    )

    @api.model
    def _load_pos_data_domain(self, data, config):
        return self._check_company_domain(config.company_id.id)
        #+ [('available_in_pos', '=', True)]

    @api.model
    def _load_pos_data_fields(self, config):
        return [
            'id', 'name', 'installment_ids'
        ]
