using CargoTrack.Dtos;
using FluentValidation;

namespace CargoTrack.Validators
{
    public class CreateTrackingEventValidator : AbstractValidator<CreateTrackingEventDto>
    {
        public CreateTrackingEventValidator()
        {
            RuleFor(x => x.Location)
                .NotEmpty().WithMessage("Konum bilgisi zorunludur.")
                .MaximumLength(100);

            RuleFor(x => x.Description)
                .NotEmpty().WithMessage("Açıklama zorunludur.")
                .MaximumLength(300);

            RuleFor(x => x.EventStatus)
                .IsInEnum().WithMessage("Geçersiz kargo durumu.");
        }
    }
}