from odoo import models, api


class AccountCardInstallment(models.Model):
    _inherit = ["account.card.installment", "pos.load.mixin"]

    @api.model
    def _load_pos_data_domain(self, data, config):
        return []

    @api.model
    def _load_pos_data_fields(self, config):
        return [
            'id', 'card_id', 'name', 'divisor', 'installment', 'surcharge_coefficient', 'bank_discount'
        ]
