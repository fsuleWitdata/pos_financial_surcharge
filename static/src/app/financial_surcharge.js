/** @odoo-module */
import { _t } from "@web/core/l10n/translation";
import { PaymentInterface } from "@point_of_sale/app/utils/payment/payment_interface";
import { ask } from "@point_of_sale/app/utils/make_awaitable_dialog";
import { AlertDialog } from "@web/core/confirmation_dialog/confirmation_dialog";
import { FinancialSurchargePopup } from "@pos_financial_surcharge/app/financial_surcharge_popup/financial_surcharge_popup";


export class FinancialSurcharge extends PaymentInterface {

    async _get_cards(){
       const res = []
       const installment_ids = this.pos.models['account.card.installment'].getAll()
       const available_card_ids = this.payment_method_id.available_card_ids.map((card)=> card.id);
       for (const card of this.pos.models['account.card'].getAll().filter((card) =>{
            return available_card_ids.includes(card.id);
       })
    ) {
            res.push({
                id: card.id,
                name: card.name,
                installments: installment_ids.filter((installment) => {
                    return installment.card_id.id == card.id;
                }).map((installment) => {
                    return {
                        id: installment.id,
                        name: installment.name,
                        divisor: installment.divisor,
                        installment: installment.installment,
                        surcharge_coefficient: installment.surcharge_coefficient,
                        bank_discount: installment.bank_discount,
                    };
                }),
            })
        }
        return res;
    }

    async sendPaymentRequest(uuid) {
        await super.sendPaymentRequest(uuid);
        const line = this.pos.models['pos.payment'].getBy('uuid', uuid);
        try {
            // During payment creation, user can't cancel the payment intent
            line.setPaymentStatus("waitingCapture");
            return await ask(
                this.env.services.dialog,
                {
                    title: 'Select payment intallment ',
                    line: line,
                    cards: await this._get_cards(),
                    order: line.pos_order_id,
                    pos: this.pos,
                },
                {},
                FinancialSurchargePopup
            ).then((result) => {
                return result;
            });

        } catch (error) {
            console.error(error);
            this._showMsg('error', "System error");
            return false;
        }
    }

    async sendPaymentCancel(order, uuid) {
        await super.sendPaymentCancel(order, uuid);
        return true;
    }

    // private methods
    _showMsg(msg, title) {
        this.env.services.dialog.add(AlertDialog, {
            title: "Error " + title,
            body: msg,
        });
    }
}
