using CargoTrack.Dtos;
using FluentValidation;

namespace CargoTrack.Validators
{
    public class CreateShipmentValidator : AbstractValidator<CreateShipmentDto>
    {
        public CreateShipmentValidator()
        {
            RuleFor(x => x.ReceiverName)
                .NotEmpty().WithMessage("Alıcı adı zorunludur.")
                .MaximumLength(100);

            RuleFor(x => x.ReceiverPhone)
                .NotEmpty().WithMessage("Alıcı telefonu zorunludur.")
                .Matches(@"^[0-9+\-\s]{10,20}$").WithMessage("Geçerli bir telefon numarası giriniz.");

            RuleFor(x => x.OriginCity)
                .NotEmpty().WithMessage("Çıkış şehri zorunludur.")
                .MaximumLength(50);

            RuleFor(x => x.DestinationCity)
                .NotEmpty().WithMessage("Varış şehri zorunludur.")
                .MaximumLength(50);

            RuleFor(x => x.WeightKg)
                .GreaterThan(0).WithMessage("Ağırlık 0 kg'dan büyük olmalıdır.")
                .LessThanOrEqualTo(500).WithMessage("Tek kargo en fazla 500 kg olabilir.");
        }
    }
}