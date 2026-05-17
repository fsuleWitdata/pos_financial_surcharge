from odoo import models, api
from odoo.osv import expression


class ProductTemplate(models.Model):
    _inherit = "product.template"

    @api.model
    def _load_pos_data_domain(self, data, config):
        domain = super()._load_pos_data_domain(data, config)
        surcharge_product = config.company_id.product_surcharge_id
        if surcharge_product:
            return expression.OR([
                [('id', '=', surcharge_product.product_tmpl_id.id)],
                domain,
            ])
        return domain
