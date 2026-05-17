import { useState } from "@odoo/owl";
import { ConfirmationDialog, AlertDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { accountTaxHelpers } from "@account/helpers/account_tax";
import { _t } from "@web/core/l10n/translation";

export class FinancialSurchargePopup extends ConfirmationDialog {
    static template = "point_of_sale.FinancialSurchargeConfirmationDialog";
    static props = {
        ...ConfirmationDialog.props,
        line: Object,
        order: Object,
        cards: Object,
        pos: Object,
    };

    // Función para crear la nota del cliente
    _createCustomerNote(installment) {
        const card_name = installment.card_id?.name || "Tarjeta desconocida";
        const installment_name = installment.name;
        const lote = this.state.lote || "No especificado";
        const cupon = this.state.cupon || "No especificado";
        return `Tarjeta: ${card_name}\nCuotas: ${installment_name}\nLote: ${lote}\nCupón: ${cupon}`;
    }

    async _confirm() {
        if (!this.state.selected_installment) {
            this._showMsg(_t("You must select an installment"), _t("Error"));
            return false;
        }

        const instalments = this.props.line.models['account.card.installment'].getAllBy('id');
        const surcharge_coefficient = instalments[this.state.selected_installment].surcharge_coefficient;
        const diff_amount = (this.state.raw_amount * surcharge_coefficient) - this.state.raw_amount;

        // Si no hay diferencia (es decir, no aplica recargo), finalizar el proceso y agregar la nota
        if (!diff_amount) {
            await this._addNoteToLastLine();
            return this.execButton(this.props.confirm);
        }

        const product_surcharge_id = this.props.pos.company.product_surcharge_id;

        if (!product_surcharge_id) {
            this._showMsg(_t("No surcharge product is configured. Please set it in POS settings."), _t("Configuration Error"));
            return false;
        }

        // Calcular el price_unit correcto considerando impuestos incluidos y excluidos
        const taxes = product_surcharge_id.product_tmpl_id?.taxes_id;
        let new_price = diff_amount;
        if (taxes && taxes.length > 0) {
            const taxDetails = accountTaxHelpers.get_tax_details(
                taxes,
                diff_amount,
                1.0,
                {
                    special_mode: "total_included",
                    rounding_method: "round_globally",
                }
            );
            new_price = taxDetails.total_excluded;
            for (const taxData of taxDetails.taxes_data) {
                if (taxData.tax.price_include) {
                    new_price += taxData.tax_amount;
                }
            }
        }

        const new_line = await this.props.pos.addLineToCurrentOrder({
            product_tmpl_id: product_surcharge_id.product_tmpl_id,
            qty: 1,
            price_unit: new_price,
            note: instalments[this.state.selected_installment].name,
        });

        if (!new_line) {
            this._showMsg(_t("Could not add surcharge product to the order."), _t("Error"));
            return false;
        }

        // Actualizamos el monto de la línea de pago usando el getter vivo `priceIncl`
        // (price_subtotal_incl es un campo serializado que solo se asigna en setOrderPrices()
        // justo antes de enviar al backend; para líneas nuevas su valor es siempre 0/undefined)
        this.props.line.setAmount(this.state.raw_amount + new_line.priceIncl);

        // Agregamos la nota al último producto de la orden
        await this._addNoteToLastLine();

        return this.execButton(this.props.confirm);
    }

    // Función para agregar la nota al último producto de la orden
    async _addNoteToLastLine() {
        // Obtenemos todas las líneas de la orden
        const orderlines = this.props.order.getOrderlines();
        const last_line = orderlines.at(-1);  // Accedemos a la última línea de la orden

        if (last_line) {
            const instalments = this.props.line.models['account.card.installment'].getAllBy('id');
            const installment = instalments[this.state.selected_installment];

            // Creamos la nota del cliente
            const customer_note = this._createCustomerNote(installment);

            // Asignamos la nota al último producto de la orden
            last_line.setCustomerNote(customer_note);

        }
    }

    static defaultProps = {
        ...ConfirmationDialog.defaultProps,
        confirmLabel: _t("Confirm Payment"),
        cancelLabel: _t("Cancel Payment"),
        title: _t("Card register"),
    };

    formatCurrency(amount) {
        return this.env.utils.formatCurrency(amount);
    }

    setup() {
        super.setup();
        this.props.body = _t(" %s", this.props.title);
        this.amount = this.env.utils.formatCurrency(this.props.line.amount);
        this.raw_amount = this.props.line.amount;
        this.cards = this.props.cards;
        this.state = useState({
            raw_amount: this.props.line.amount,
            selected_installment: "",
            lote: "",
            cupon: "",
        });
    }

    _showMsg(msg, title) {
        this.env.services.dialog.add(AlertDialog, {
            title: "Error " + title,
            body: msg,
        });
    }
}
